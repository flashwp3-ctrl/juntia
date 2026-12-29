# Juntia — Documento maestro del producto

**Versión:** 1.3 (dirección visual y decisiones P0 cerradas) · **Fecha:** 2 de noviembre de 2026 · **Estado:** F0-a cerrada; F0-b cerrada en especificación; implementada y en producción, pendiente de la aceptación humana de P0-1 (nivel B) (§15.1); MVP-1 declarado (aceptación técnica, nivel A, para uso privado; §15.1). *Constancia:* la v1.3 decía «listo para empezar la implementación de P0». El cuerpo del documento conserva el texto de v1.2; la **§15 (Actualización v1.3)** registra las decisiones posteriores y **prevalece** donde difiera.

> **Nombre de producto elegido por los dos fundadores:** **Juntia**. Se utilizará en la interfaz, los documentos y las exploraciones de diseño desde F0-a. No se ha registrado ninguna marca ni comprado ningún dominio; antes de una publicación comercial se revisarán antecedentes marcarios y disponibilidad real. El desarrollo privado **no se bloquea** por esa diligencia. El repositorio/carpeta puede llamarse `juntia`; si ya existe uno llamado `ronda`, se conserva su historial y se cambia la marca sin recrearlo. La investigación de precios sigue separada en `docs/research/` y NO define requisitos del MVP.

## 1. Resumen ejecutivo y contrato de lanzamiento

Juntia es una aplicación web progresiva (PWA) de **finanzas personales y compartidas, mobile-first**, pensada inicialmente para dos personas en Medellín. Debe permitir que cada una registre gastos propios, elija qué comparte, gestione gastos de pareja y grupos, entienda los saldos y pueda liquidarlos sin confundir quién pagó con quién consumió. El producto debe ser excelente desde su **primera versión real**, no un panel básico que se embellezca meses después.

**Propuesta de valor:** «Lo tuyo, lo mío y lo nuestro, claro de un vistazo». La marca elegida es **Juntia**; el eslogan sigue siendo copy editable durante F0.

**Contrato innegociable:** la primera entrega privada que usarán ambos reúne **funcionalidad real + alta calidad de diseño + animaciones con propósito + excelente experiencia móvil y escritorio**. Ninguna de estas cuatro áreas se pospone a una supuesta «fase de pulido». El alcance se recorta eliminando funciones no esenciales, **no bajando el estándar visual**.

| Dimensión | Primera versión privada («MVP-1 premium») | Después, sin bloquearla |
| --- | --- | --- |
| Uso real | Auth, espacios privados, pareja, gastos, repartos, balances, liquidaciones, historial y metas personales/compartidas con aportes registrados | Grupos avanzados, OCR, voz, automatizaciones |
| Presupuestos | **Opcionales**: registrar gastos y ahorrar hacia metas funciona sin presupuesto; crear/ver límites básicos si se desea | Sugerencias basadas en historial, reglas de aporte automático y metas avanzadas |
| Diseño | Dirección visual propia, sistema de componentes, S1–S4 y la experiencia de metas S5; mobile y desktop excelentes | Landing narrativa, case study, variantes experimentales |
| Motion | `MOTION.md`, transiciones contextuales, captura, balance, relato de gasto y progreso de metas; reduced motion | Motion decorativo y experimentación de marketing |
| Confianza | Dinero determinista, privacidad real/RLS, idempotencia, exportación inicial, manejo de errores | Offline completo, integraciones bancarias |
| Inteligencia | Métricas descriptivas calculadas sin LLM | Gemini/Jev, ofertas, price intelligence y recomendaciones |

**Dos objetivos simultáneos en MVP-1:** (1) tú y tu pareja deben poder usar Juntia diariamente sin necesitar otra app para el flujo básico; (2) ambos deben abrirla y sentir que es un producto diseñado con carácter y detalle, también al usarla en escritorio. La intención de competir en Awwwards/Webby es una **aspiración de calidad de ejecución**, no una garantía de premio.

**Puerta de salida de MVP-1 (release gate):** el uso interno con datos reales está permitido desde P0-1, una vez que los controles de integridad, RLS y recuperación del slice estén verificados; este gate corresponde exclusivamente a declarar el lanzamiento privado completo, no bloquea las pruebas tempranas. Para declarar MVP-1, ambos usuarios, con cuentas y dispositivos distintos, completan el escenario de aceptación de la §4 **incluyendo meta privada y meta compartida** con datos reales, sin fugas ni incoherencias; aprueban estética, legibilidad, interacciones y fluidez en **390 y 1440 px**; todo funciona con movimiento reducido. **No se publica el MVP si solo está «funcional pero feo», ni si es precioso pero calcula mal.**

> **Enmienda del 25 de noviembre de 2026** (§15.10, decisión 30). Declarar MVP-1 es su **aceptación técnica** (30.5): conserva todas las verificaciones técnicas, de dispositivo, de accesibilidad, de seguridad, de privacidad, de restauración y de aprobación humana. El uso con datos reales durante **siete días consecutivos** es la **validación por uso real**: se conserva, pero se aplaza hasta que existan Planes y la planificación financiera que los fundadores necesitan (30.6). Cómo se cubre el escenario de §4 de este párrafo, si con la corrida delegada del PR #104 o con la sesión de los dos, está en la 30.7.

**Límite del alcance:** el motor de ofertas de supermercados, matching de productos, scraper, Google Search Grounding, Jev, restaurante frecuente, campañas de descuento y alertas automáticas son una línea de producto posterior, documentada en `docs/research/oportunidades.md`; **no entran en las dependencias ni en los criterios de aceptación del MVP-1**.

## 2. Visión, usuarios, principios y límites

### 2.1 Visión

Entender las finanzas propias y compartidas, **lo que gastamos y lo que apartamos para metas**, sin administrar una hoja de cálculo. La pregunta orientadora es «¿cómo vamos este mes: tú, yo y nosotros, y qué estamos construyendo?». La experiencia debe ser tan clara como Tricount para anotar y saldar gastos, y desarrollar una identidad visual propia sin copiarla.

### 2.2 Usuarios

- **Yo:** registro de gastos e ingresos privados, categorías, historial, meta individual y análisis, con o sin presupuestos.
- **Nosotros:** gastos compartidos de dos personas, quién pagó, quién consumió, saldos, liquidaciones, **meta compartida con aportes atribuibles** y presupuesto conjunto **solo si lo activan**.
- **Grupo:** motor común extensible a N personas; P0 prioriza pareja de dos, sin bloquear diseño de autorización para grupos más amplios.
- **Visitante futuro:** demo pública ficticia y case study, sin acceso a datos privados; no bloquea MVP-1.

### 2.3 Principios

1. **Registrar antes de planificar.** La app es plenamente utilizable **sin presupuesto**, también al crear metas; su ausencia nunca equivale a «límite = 0».
2. **Una misma experiencia hermosa y real.** Diseño, microinteracciones y calidad técnica se entregan junto con las funciones que representan; no hay una fase de cosmética obligatoria post-MVP.
3. **Mobile-first, desktop-first class.** Diseñar primero el flujo táctil, pero crear composición, densidad y navegación específicas para ordenador; no estirar tarjetas.
4. **Captura en menos de 10 s** para el caso habitual tras onboarding, sin sacrificar la validación financiera.
5. **Dimensiones financieras separadas:** gasto, consumo asignado, pagado, deuda y ahorro asignado a metas; nunca confundir ahorro con consumo ni aportes con obligaciones entre integrantes.
6. **Privacidad por defecto:** un gasto privado nunca se revela a miembros de grupos, tampoco por agregados, errores ni analítica.
7. **Movimiento semántico:** animación que explica relaciones, cambios y estados. Soporta reduced motion, lectores de pantalla, latencia y fallos.
8. **Sin culpa:** no mensajes punitivos, rankings de pareja ni alarmas por no crear presupuesto.
9. **Decisiones verificables:** IA jamás altera cifras oficiales; no inventar precios ni garantizar «te alcanza».
10. **Sin sobreingeniería:** tests sólidos de dinero/seguridad, smoke E2E de lo esencial y QA visual obligatorio; PRs pequeños.

### 2.4 Exclusiones conscientes del MVP-1

No conexión bancaria, **custodia o transferencia automática de dinero**, compra de inversiones financieras, rentabilidades, OCR, captura por voz, sincronización offline completa, IA, comparación automática de productos, scraping, notificaciones de promociones, campañas Hot Sale, multi-SKU, motor de restaurantes, gamificación y monetización. La instalación como PWA puede prepararse de forma mínima y segura, sin prometer guardado offline.

**DEC-R17 — No presumir liquidez:** sin presupuesto nunca decir «te alcanza»; **con presupuesto tampoco** se deduce saldo de cuenta o capacidad de pago, salvo que exista información específica y suficiente. Presupuesto disponible ≠ dinero bancario disponible.

## 3. Alcance por entregas, no por sueños

El lanzamiento se llama **MVP-1 premium**. Puede tener entregas internas graduales, pero **la primera versión que ambos adoptan debe estar funcional y visualmente aprobada a la vez**. «Fase 0» es una exploración breve, no un proyecto paralelo de meses.

| Clasificación | Alcance | Nota |
| --- | --- | --- |
| **F0-a (preparación)** | 3 direcciones **estáticas** del Inicio; cada una a 390/1440 px, misma fixture | Elegir una; sin backend ni clips de motion |
| **F0-b (fundación visual)** | `DESIGN.md`, `MOTION.md`, app shell mobile/desktop, Expense Flow prototipo y estados con/sin presupuesto | No construir todo el producto con datos ficticios |
| **MVP-1 / P0 funcional** | Cuentas, privacidad, pareja, invitación, movimientos, repartos 50/50 y personalizados, saldos y liquidaciones | Datos reales, autorización y cálculos correctos |
| **MVP-1 / P0 planificación** | Gastos sin presupuesto como primera clase; crear/editar/desactivar presupuesto mensual opcional; **metas individuales y compartidas, aportes, retiros propios y uso de fondos vinculado a gasto** | No autogenerar límite ni confundir aportes con gastos |
| **MVP-1 / P0 visual** | S1–S4 y **S5 Goal Journey** en los flujos reales; dashboard, lista y formularios premium en móvil y escritorio | S5 es compacta y semántica, no una sub-app |
| **MVP-1 / P0 confianza** | RLS, idempotencia, pruebas de dinero, accesibilidad, error/loading/empty, exportación básica y recuperación | Bloqueante para uso de dinero real |
| **P1, después del MVP** | Recurrentes, presets, presupuestos sugeridos a partir de historial, **aportes programados y simulaciones avanzadas de metas**, análisis detallado, demo pública/case study | Se prioriza según uso real |
| **P1/P2 investigación** | Spike controlado de precios **tras cuatro semanas consecutivas de uso estable de MVP-1 por ambos usuarios** | Documento independiente, sin comprometer release |
| **P2** | OCR, voz, importación CSV, offline robusto, multidivisa, ofertas, Jev, Gemini y notificaciones | Cada funcionalidad por validar |

**Regla única para iniciar el spike de precios:** cuatro semanas consecutivas de uso estable de MVP-1 por ambos usuarios, sin defectos críticos de dinero, privacidad o pérdida de datos. No se exige completar MVP-2 ni MVP-3; esto no bloquea leer y conservar investigación, pero sí iniciar la integración de precios en el producto.

**No entra en F0:** landing pública, modo demo completo, benchmarking formal, Pro/monetización, sistema de precios. La demo interna con fixtures es un medio de QA; la **demo pública navegable** para portafolio puede prepararse tras abrir uso privado y no debe consumir el tiempo del flujo real.

**Regla de recorte cuando haya presión:** quitar una funcionalidad periférica o limitar grupos a pareja, pero preservar las experiencias S1–S5 dentro de los casos básicos, la calidad de datos y la privacidad. Si una animación experimental consume demasiado tiempo, reducir su complejidad sin eliminar su intención visual ni la elegancia del flujo.

## 4. Historias de usuario y pruebas de aceptación

Las historias de dinero son contratos automatizados. Las historias de UX se comprueban en teléfonos y escritorio, no solo con capturas de una UI estática.

| ID | Historia | Resultado verificable |
| --- | --- | --- |
| US-01 | Gasto privado, sin presupuesto | A registra COP 45.000 de transporte y solo A puede verlo. Dashboard muestra el gasto y **no** muestra presupuesto cero ni exceso. |
| US-02 | Cena en pareja | COP 180.000 pagados por A, 50/50: pareja gastó 180.000, A y B consumieron 90.000; B debe 90.000. Liquidación B→A por 90.000 deja deuda cero sin alterar gasto. |
| US-03 | Distribución personalizada | COP 150.000 al 70/30 deja 105.000/45.000 exactos; suma de asignaciones idéntica a total. |
| US-04 | Presupuesto opcional activo | Grupo crea presupuesto de restaurantes de 1.000.000 y gasta 1.180.000: 118% y 180.000 de exceso. Al desactivarlo siguen apareciendo gasto e historial, **no** cifras de límite cero. |
| US-05 | Privacidad RLS | Usuario ajeno no ve transacciones ni agregados privados o grupales, incluso invocando consultas sin filtros de cliente. |
| US-06 | Cambios y auditoría | Ediciones y anulaciones conservan historial auditado; liquidaciones realizadas no se reescriben en silencio. |
| US-07 | Sugerencia futura | Un presupuesto sugerido nunca se activa sin confirmación; con poca evidencia se omite la cifra. **No bloquea MVP-1.** |
| US-08 | Sin doble conteo | Gasto grupal 400.000 al 50/50: 400.000 del grupo, 200.000 asignados a cada persona; nunca se suman vistas solapadas a 800.000. |
| US-09 | Liquidez | Con o sin presupuesto, «restante del presupuesto» nunca se etiqueta «dinero que tienes» o «te alcanza». |
| US-10 | Corrección posterior a liquidación | Recalcular saldos si cambia el gasto sin modificar la liquidación confirmada; visualizar saldo invertido si corresponde. |
| US-11 | Miembros salientes | Si no existe snapshot histórico seguro, no se habilita salida/expulsión desde UI; no se pierden hechos propios silenciosamente. |
| US-12 | Captura rápida | Tras onboarding, registrar un gasto típico con cantidad/categoría/contexto en mediana <10 s en teléfono real; sin doble envío. |
| US-13 | Presupuesto ausente | No se obliga a crearlo al registrarse, al registrar gasto, al abrir dashboard ni al invitar a pareja. |
| US-14 | Transición de contexto | Cambiar Yo/Nosotros actualiza cifras, color/estructura y accesibilidad sin mostrar por un instante datos de otro alcance. |
| US-15 | Experiencia desktop | A 1440 px hay layout editorial con navegación, jerarquía y densidad propios; la pantalla no es el diseño móvil ampliado. |
| US-16 | Shared Balance | El usuario comprende quién debe, cuánto y cómo saldar, con visualización elegante que no parece una competencia. |
| US-17 | Reduced motion | Captura, cambio de contexto, relato de gasto y balance son completamente utilizables sin animaciones expresivas. |
| US-18 | Meta individual sin presupuesto | A crea una meta privada de 2.000.000 y asigna 250.000; solo A la ve. El progreso muestra 250.000, `gasto_consumo` queda igual, `aporte_a_metas` aumenta 250.000 y no se inventa límite de presupuesto. |
| US-19 | Meta compartida | A aporta 300.000 y B aporta 200.000 a una meta de pareja. El progreso es 500.000; los aportes son visibles con autor; no crean deuda ni liquidación por defecto y no alteran gastos. |
| US-20 | Gasto financiado con meta | Se utiliza 500.000 de una meta ya fondeada para una compra de 500.000. La meta baja 500.000, se crea o vincula **un único gasto real** y el indicador `total_destinado_neto` evita volver a considerar esos mismos 500.000 como dinero nuevo. |
| US-21 | Reserva frente a transferencia | Al reservar 100.000 dentro de la app, se muestra «apartado en Juntia» sin afirmar que cambió el saldo bancario. Si se declara transferencia a otra cuenta, se etiqueta «transferencia declarada», no «verificada por banco». |
| US-22 | Privacidad y autorización de metas | Un tercero no ve metas privadas ni sus aportes. Un miembro solo lee metas compartidas de grupos donde está autorizado y no puede atribuirse aportes de otra persona. |
| US-23 | Correcciones y retiro seguro | Un retiro o anulación de aporte no puede dejar la meta con saldo negativo ni modificar el histórico sin auditoría; la operación de gasto financiado y uso de meta es atómica e idempotente. |

**Escenario de aceptación de pareja antes del lanzamiento:** cada uno crea su cuenta, A registra gasto privado, B verifica que no puede verlo, crean pareja, registran 5 gastos compartidos (uno 70/30), realizan una liquidación parcial y otra completa, revisan la actividad mensual, crean una **meta individual y otra compartida**, realizan aportes independientes, registran un gasto financiado desde meta sin doble conteo, crean opcionalmente un presupuesto, lo desactivan y verifican que gastos y metas siguen visibles; completan las mismas tareas en móvil y escritorio. El equipo registra fallos y los corrige antes del lanzamiento.

**Prueba ligera de competencia:** usar Tricount juntos durante unos **20 minutos en un teléfono** para observar fricciones de registro y liquidación; no se exige informe formal ni bloquea F0.

## 5. Dominio y reglas de dinero

### 5.1 Dimensiones financieras que no deben confundirse

| Métrica | Definición | ¿Altera presupuesto? |
| --- | --- | --- |
| `group_total` | Suma de gastos activos atribuidos a ese grupo y periodo | Sí: presupuesto del grupo |
| `personal_consumption` | Gastos privados propios + partes que corresponden al usuario en gastos grupales | Sí: presupuestos personales |
| `gross_paid` | Total que la persona pagó originalmente por gastos | No: refleja pagos, no consumo |
| `net_cash_outflow` | Salidas por gastos + liquidaciones enviadas − liquidaciones recibidas; sin fingir saldo bancario | No: indicador de flujo en el sistema |
| `net_owed` | Saldo del integrante frente al grupo por gasto pagado, partes asignadas y liquidaciones | No |
| `settlement` | Movimiento de compensación registrado entre integrantes | Nunca: no es un gasto |
| `goal_contribution` | Aporte registrado a una meta individual o compartida; representa **destinación de dinero**, no gasto de consumo | No; suma al indicador de dinero destinado |
| `goal_withdrawal` | Reversión/retiro de una asignación, auditado; reduce el saldo de la meta | No; resta del dinero destinado neto |
| `goal_usage` | Uso de fondos previamente asignados para financiar **un gasto vinculado** | El gasto vinculado sí cuenta; el uso no cuenta dos veces |

**Signo del balance:** saldo positivo = el grupo le debe a la persona; negativo = la persona debe al grupo. La suma de balances de un grupo debe dar cero con moneda homogénea y reglas de redondeo consistentes.

**Ejemplo de referencia:** comida de COP 180.000 pagada por A, reparto 50/50.

| Indicador | Antes | Después de B→A por COP 90.000 |
| --- | ---: | ---: |
| Gasto grupal | 180.000 | 180.000 |
| Consumo A | 90.000 | 90.000 |
| Consumo B | 90.000 | 90.000 |
| Pagado originalmente por A | 180.000 | 180.000 |
| Flujo neto de A dentro del sistema | 180.000 salida | 90.000 salida |
| Saldo a favor de A | 90.000 | 0 |
| Deuda de B | 90.000 | 0 |

**Las metas NO alteran `net_owed`** ni generan deudas por diferencias entre aportes. Una meta de pareja suma aportaciones declaradas; no impone un reparto 50/50 de ahorro, salvo que se implemente más adelante un compromiso explícito independiente.

**Fórmula por integrante para un grupo, sin cuentas múltiples:**

`net_owed = sum(pagos_de_gastos) − sum(partes_asignadas) − sum(liquidaciones_recibidas) + sum(liquidaciones_enviadas)`.

Liquidaciones parciales son válidas; el total neto se recalcula en cada cambio. Para P0 **no se permite registrar una liquidación que aumente deliberadamente el sobrepago**, salvo que una corrección posterior produzca un saldo invertido. Las liquidaciones deben asociarse a dos miembros activos del mismo grupo y a una moneda idéntica. Si existe deuda neta entre ambos, el importe de liquidación se limita a la deuda pendiente de la dirección elegida; no se implementa una optimización automática compleja para N personas en P0.

### 5.2 Importes, moneda, periodo y precisión

- Persistir importes como enteros de **unidades menores ISO 4217** (`bigint` en PostgreSQL), nunca `float` ni dinero en números JS de punto flotante. Serializar al frontend en strings decimales cuando corresponda.
- COP tiene escala ISO de dos decimales; para el ingreso manual P0 de COP se aceptan pesos enteros, se convierten de forma exacta a unidades menores y se muestran sin decimales habituales. No confundir «pesos ingresados» con «centavos almacenados».
- Cada transacción lleva código de moneda ISO 4217. En P0, gastos de grupo y liquidaciones usan la moneda configurada del grupo; una operación distinta se rechaza, no se convierte silenciosamente.
- `transaction_date` define el mes presupuestal; `created_at`/`updated_at` son auditoría. El periodo mensual se interpreta según la zona horaria explícita del contexto (inicialmente `America/Bogota`).
- Un cálculo de redondeo por partes siempre produce suma exacta igual al importe origen. Para porcentajes, aplicar asignación de mayor residuo y desempate estable por identificador de participante (algoritmo versionado), en vez de asumir arbitrariamente que todos los centavos van al pagador.
- `budget_remaining` existe **solo si hay presupuesto activo**, puede ser negativo y muestra «excedido» en lugar de ocultarlo en cero. Las categorías no asignadas deben contar en el total de gastos del contexto. **Los aportes a metas no son consumo de categorías presupuestales; tienen seguimiento separado.**
- Usar eventos/estados de anulación auditada, no eliminación silenciosa de movimientos financieros.

### 5.3 DEC-R01 — Presupuestos opcionales y no aditivos

**Presupuesto ausente no es presupuesto cero.** El dominio diferencia expresamente: (a) no existe presupuesto, (b) existe presupuesto activo con límite válido, (c) presupuesto archivado/desactivado. Las consultas no fabrican `limit=0` mediante `COALESCE`; el frontend recibe `budget: null` o un estado tipado equivalente. El límite monetario cero **no se admite** como presupuesto activo en P0, salvo una regla de producto explícita futura.

El registro, historial, resumen por categoría, importes mensuales, balances y liquidaciones funcionan sin presupuesto. El onboarding no pregunta obligatoriamente «¿cuánto quieres gastar?»; ofrece esa opción como secundaria. Sin presupuesto, dashboard y **Spending Story** usan transacciones, tendencias disponibles y categoría, no «restante», «excedido» ni barras vacías fingiendo límites. Con presupuesto activo aparecen consumo, porcentaje, desviación y ritmo.

Existen dos atribuciones paralelas **no aditivas**:

1. **Presupuesto grupal opcional:** consume el importe completo de gastos activos del grupo/periodo/categoría. Nunca incorpora gastos privados.
2. **Presupuesto personal opcional:** consume gastos privados de la persona y la parte económica asignada a esa persona en gastos grupales de la categoría/periodo.

Ejemplo: mercado grupal 400.000, 50/50. Si existen los tres presupuestos, el grupo consume 400.000; cada persona consume 200.000. No sumar 400.000 + 200.000 + 200.000 como «gasto consolidado». El gasto total real viene de transacciones únicas. Si no existe uno o ninguno de los presupuestos, el consumo y los gastos **siguen existiendo**.

Presupuestos P0: mensuales, por contexto/categoría/moneda/periodo; crear, editar, archivar y consultar histórico. El catálogo canónico evita mapeos ambiguos; categorías custom P1. Ingresos y liquidaciones no cuentan como consumo. La UI etiqueta claramente período, contexto y moneda. El modo sin presupuesto se diseña y prueba tan cuidadosamente como el modo con presupuesto.

**Presupuesto sugerido (posterior, DEC-R01-S):** no activar automáticamente. Con pocas transacciones no proponer importe; con al menos un periodo razonablemente completo se podría mostrar una hipótesis editable con incertidumbre; con varios meses comparar categorías/medianas y gastos extraordinarios. Activación siempre manual y opt-in. El umbral exacto se calibra con datos y UX reales, no con números arbitrarios en P0.

**DEC-R17 — Asequibilidad:** ningún presupuesto, ni siquiera uno holgado, demuestra que alguien disponga del dinero en caja o cuenta. Juntia no dice «te alcanza», «puedes pagarlo» o «es financieramente seguro» sin datos suficientes y una política de inferencia explicitada; en MVP-1 se limita a describir gasto y presupuesto.

### 5.4 Edición, anulaciones, correcciones y devolución

- **Edición:** registrar actor, instante, valor anterior y nuevo en auditoría. Actualizar el estado efectivo del gasto y recalcular partes y balances mediante una operación atómica.
- **Anulación:** excluir el gasto anulado de agregados actuales; conservar su rastro de auditoría. No borrar liquidaciones previas relacionadas.
- **Gasto ya liquidado:** si una corrección invierte el balance del grupo, mostrar saldo a favor o deuda revisada; nunca «revertir» una transferencia real sin un nuevo asiento explícito.
- **Reembolso completo en P0:** puede representarse como anulación **solo si realmente revierte íntegramente el gasto original**; si hubo consumo parcial o devolución parcial, no manipular el gasto con importe negativo arbitrario. Usar modelo explícito de refund vinculado en P1.
- **Idempotencia:** cliente genera `idempotency_key` única por intención de escritura; servidor impone unicidad por actor/acción/contexto, para evitar duplicados en doble tap o reintentos.
- **Atomicidad:** creación/edición de gasto y asignaciones se confirman o revierten como una unidad; no se deja un gasto sin reparto válido.

### 5.5 Reglas de participantes y lifecycle

- Un grupo de tipo `couple` admite **máximo dos integrantes activos**; el tipo `group` permite N según política de producto.
- Un grupo nunca ve movimientos privados, aunque pertenezca a las mismas personas.
- El creador es `owner`; el rol `member` puede registrar y consultar según permisos. Solo `owner` administra invitaciones, roles y cierre de grupo en P0.
- Invitaciones: token aleatorio almacenado como hash, caducidad, aceptación autenticada, un solo uso, validación de límite de participantes y protección contra repetición.
- **Salida/expulsión (ADR-003):** por defecto, revocar inmediatamente el acceso al grupo, sus movimientos, participantes y archivos. Para preservar hechos propios, antes de habilitar la acción se implementa un **resumen histórico mínimo, propiedad del miembro**, con fecha, monto pagado, parte asignada, categoría canónica y saldo final al momento de salir, sin notas ni adjuntos de otras personas. No otorga acceso a los registros activos del grupo. Si el resumen seguro aún no existe, la UI de salida/expulsión queda deshabilitada en P0 y documentada como pendiente; no implementar una revocación que destruya el historial del usuario por accidente.
- Si al salir hay deuda, solicitar primero resolución o confirmar un proceso explícito de cierre, sin generar liquidaciones ficticias.
- Los exportes de datos propios y el borrado de cuenta respetan derechos aplicables y retención/auditoría estrictamente necesaria; la política final requiere revisión legal antes de publicación pública.

### 5.6 DEC-G01 a DEC-G06 — Metas individuales y compartidas (P0)

**Objetivo funcional:** permitir reservar o registrar aportes hacia una meta sin convertirlos artificialmente en consumo; mostrar cuánto del dinero del período se destinó a **gastos** y cuánto a **metas**. No es una cuenta bancaria, instrumento de inversión, billetera custodiada ni promesa de rentabilidad. Se usará el término **«aporte a una meta»** o «ahorro destinado», no «inversión financiera» por defecto.

**DEC-G01 — Tipos y alcance.** Una meta (`goal`) tiene propietario **privado** (`owner_user_id`) **XOR** grupo (`group_id`), título, icono/categoría visual, monto objetivo positivo, moneda COP P0, fecha objetivo opcional y estado `active | completed | archived`. Metas privadas solo para su propietario; metas compartidas visibles a integrantes activos autorizados. Las metas funcionan **con presupuesto y sin él** y no tienen obligación de porcentaje de aporte entre integrantes. Para P0 solo pareja de dos en UI, con dominio preparado para grupos N.

**DEC-G02 — Operaciones permitidas.** Crear/editar meta; aportar (`goal_contribution`), consultar aportes por miembro, **retirar o desasignar contribuciones propias no consumidas** con motivo, registrar uso de fondos contra **un gasto real** (`goal_usage` vinculado a `transaction_id`) y archivar cuando el balance esté reconciliado. Todas con actor, timestamp, idempotencia y auditoría. No se crea un banco ni movimientos automáticos. Una modificación no puede forzar saldo negativo; el gasto y su uso de meta se registran de forma atómica. Al retirar recursos compartidos de terceros o pretender utilizar sus aportes, P0 requiere **confirmación explícita del otro miembro** antes de aplicarse; si no está implementada, la operación queda bloqueada, sin vía de autorización implícita.

**DEC-G03 — Reserva declarativa vs transferencia.** Cada aporte indica `funding_mode`: `reserved` (dinero mentalmente apartado **dentro de Juntia**, sin salida bancaria demostrada) o `transferred_declared` (usuario declara haber movido dinero a una cuenta propia, **sin verificación bancaria**). Ambos aumentan el progreso de la meta, pero solo la transferencia puede describirse como movimiento entre cuentas declarado. No inferir saldos bancarios reales o liquidez a partir de la reserva. P0 no rastrea entidades bancarias ni concilia estados externos.

**DEC-G04 — Métricas y anti-doble-conteo.** El uso de una meta compartida se atribuye a los **aportantes cuyos fondos asignados se consumen**, no automáticamente al mismo 50/50 del gasto: cada uso conserva sus `goal_usage_allocations` exactas por integrante, y la suma equivale al uso total. El gasto mantiene su reparto económico independiente. Esta separación hace que el `total_destinado_neto` individual y el grupal concilien sin imputar ahorro de otra persona. Si no existe atribución válida o falta consentimiento sobre aportes ajenos, rechazar la operación. Se muestran en paralelo:

- `gasto_consumo`: compras y servicios reales del periodo, privados más partes asignadas según la vista; **no incluye aportes a metas**.
- `aporte_a_metas`: nuevas asignaciones en el periodo; en vista grupal se presenta el total y en vista individual solo los aportes propios, **sin sumarlos entre vistas**.
- `retiro_de_metas`: dinero desasignado durante el periodo, no equivale a ingreso ganado.
- `gasto_financiado_con_meta`: porción de un gasto real enlazada a fondos antes asignados; el mismo gasto sigue en `gasto_consumo`, pero se identifica como financiado con ahorro previo.
- **`total_destinado_neto` (métrica de planificación, no saldo bancario)** = `gasto_consumo + aporte_a_metas − retiro_de_metas − gasto_financiado_con_meta`. Esto evita contar dos veces un mismo dinero cuando se ahorra en un periodo y se utiliza después. Puede ser negativo en periodos de liberación neta; explicar el signo y nunca renombrarlo como «total gastado».

Ejemplo A: noviembre, COP 2.000.000 de consumo y COP 500.000 apartados para viaje: **gasto COP 2.000.000, aportes COP 500.000, total destinado neto COP 2.500.000**. Ejemplo B: diciembre, se compra algo por COP 500.000 usando íntegramente aquella meta: **gasto de consumo COP 500.000, gasto financiado con meta COP 500.000 y dinero nuevo destinado neto a ese uso COP 0**. La actividad conserva el gasto como compra real y muestra el uso del ahorro anterior. Si se libera una reserva en vez de comprar, el retiro se presenta como reasignación, no ingreso. La fórmula debe implementarse mediante funciones puras probadas; no mezclar resúmenes de **Yo** y **Nosotros** para fabricar un consolidado duplicado.

**DEC-G05 — Progreso y cierres.** `goal_balance = Σ contributions − Σ withdrawals − Σ usages`, siempre ≥ 0 por meta. `progress = goal_balance / target`, con estado de meta completada configurable (el objetivo alcanzado no implica que se haya comprado nada). Al financiar una compra y disminuir el balance, la actividad conserva el hito de ahorro alcanzado y muestra explícitamente el uso; no ocultar el movimiento histórico. Si una meta se supera, mostrar excedente de manera neutra. No calcular intereses, rendimientos ni valorizaciones sin fuente independiente.

**DEC-G06 — Privacidad, membresía e integridad.** Una aportación privada jamás es visible a la pareja. En metas compartidas, actor y contribuyente deben ser miembros activos, salvo snapshots históricos seguros según ADR-003; el cliente no puede crear aportes a nombre de terceros. Acciones sensibles comprobadas en servidor y RLS; `goal_usage` requiere gasto del mismo contexto, misma moneda, fondos disponibles **por aportante**, distribución de uso reconciliada y confirmaciones requeridas. Auditoría, idempotencia y validación de cantidades son **bloqueantes**. Las contribuciones no cambian `net_owed`, `group_total` ni el consumo de presupuestos.

**Alcance de P0:** metas personal/pareja, importe y fecha opcional, progreso, aportes, retiro propio y compra vinculada a meta, con diseño premium. Fuera de P0: débitos automáticos, banca conectada, metas con rendimientos, inversiones reales, multimoneda, metas condicionales, reglas de contribuciones periódicas, aprobación de N participantes y sugerencias IA.

## 6. Dirección de arte y sistema de motion — parte del MVP

### 6.1 Identidad visual

**Territorio provisional:** *Warm Editorial Finance*: composición editorial premium + precisión financiera + calidez humana. La identidad de **Juntia** parte de juntar, construir y avanzar; arcos, trayectorias, proximidad y conexiones pueden expresar esa idea, sin imponer un logotipo antes de elegir la dirección. Evitar dashboards de tarjetas indistinguibles, exceso de degradados, decoraciones que no enseñan nada y copia de otros productos.

**Principio creativo:** «Expresar sin distraer; informar sin juzgar». La ambición es construir una obra web con criterio de diseño —potencialmente presentable a Awwwards o Webby— y un producto que merezca ser usado, **sin garantizar nominación ni premio**.

**Tipografía candidata:** Instrument Serif para titulares editoriales puntuales, Geist o Manrope para UI, Geist Mono para microetiquetas; revisar licencias. Números tabulares y formato COP de Colombia. Las elecciones finales se cierran tras F0-a.

| Token propuesto | Claro | Uso |
| --- | --- | --- |
| `canvas` | `#F7F6F2` | Fondo general |
| `ink` | `#15241F` | Lectura principal |
| `surface` | `#FFFFFF` | Contenedores |
| `primary` | `#356A53` | Acciones, contraste por verificar |
| `lime-soft` | `#D9E5C7` | Apoyos y progresos |
| `alert-coral` | `#C86553` | Exceso, nunca solo color |
| `sand` | `#E6D6BF` | Acentos |
| `ink-muted` | `#60716A` | Texto secundario, validar AA |

Se diseña un tema oscuro propio por tokens semánticos, no mediante inversión automática de colores. **DESIGN.md** determina tipografía, ritmo de espaciado, componentes, layouts, tokens y ejemplos aprobados. Ninguna skill puede reemplazar esa decisión sin revisión humana.

### 6.1.1 Sistema de iconografía — obligatorio en MVP-1 (DEC-V03)

**Problema que evita:** una interfaz con excelente tipografía y motion puede seguir sintiéndose genérica o incompleta si la navegación, las categorías y los estados quedan sin iconos. La iconografía es una **parte explícita del diseño aprobado**, no un agregado decorativo al finalizar.

**Bibliotecas candidatas gratuitas y compatibles con uso comercial (verificar licencia al instalar):**

| Biblioteca | Licencia | Carácter | Uso sugerido |
| --- | --- | --- | --- |
| [Phosphor Icons](https://phosphoricons.com/) / `@phosphor-icons/react` | MIT | Expresiva; familias regular, bold, fill y duotone | **Primera candidata** para la identidad cálida y editorial |
| [Tabler Icons](https://tabler.io/icons) / `@tabler/icons-react` | MIT | Precisa, extensa, línea consistente | Alternativa si se elige Quiet Precision |
| [Lucide](https://lucide.dev/) / `lucide-react` | ISC | Sobria y muy integrada con shadcn | Alternativa técnica si se necesita máxima simplicidad |
| [Iconoir](https://iconoir.com/) / `iconoir-react` | MIT | Delgada y refinada, trazo 1.5px | Alternativa para dirección minimalista |

**Decisión:** F0-a compara **tratamiento iconográfico visible** en cada una de las tres propuestas. F0-b elige **una biblioteca primaria**, documenta el porqué y bloquea su uso consistente en `DESIGN.md`. Phosphor es el valor predeterminado **propuesto**, no una elección impuesta antes de ver las tres direcciones. Evitar mezclar Phosphor, Lucide y Tabler en una misma pantalla por conveniencia. Si shadcn trae iconos Lucide por defecto y se elige Phosphor, se adaptan los componentes para usar el sistema seleccionado. Iconos especiales, ilustraciones SVG propias y logos de marca externa son excepciones documentadas.

**Inventario mínimo obligatorio para el primer MVP:**

- **Navegación:** Inicio, Movimientos, **Metas**, Plan/Presupuestos, Nosotros/Grupo, Perfil y acción principal Agregar; la agrupación final respeta el espacio móvil.
- **Categorías:** supermercado/mercado, restaurantes, hogar, transporte, salud, entretenimiento, compras, servicios/suscripciones e ingresos. Incluir estado «Otra»; categorías editables utilizan un fallback coherente.
- **Acciones y estados:** guardar, editar, buscar, filtrar, compartir, dividir, liquidar, **aportar a meta, retirar, progreso, meta completada**, volver, confirmar, advertencia, error, éxito, sincronizando, sin movimientos y sin presupuesto.
- **Identidad propia:** pictogramas/SVG de autor solo en puntos memorables (empty states, Shared Balance, Spending Story, **Goal Journey** y momentos de onboarding), con lenguaje visual emparentado con arcos y trayectorias; no usar emojis como reemplazo de iconografía del producto.

**Reglas de diseño/implementación:**

1. `DESIGN.md` contiene selección de set, mapa semántico `concepto → icono`, tamaños, pesos, color, estados activos y ejemplos mobile/desktop. Se crea un `AppIcon` o wrapper tipado para impedir variaciones arbitrarias.
2. Tamaños orientativos: **16 px** para metadatos, **20–24 px** en acciones y navegación, **28–32 px** en momentos destacados. Íconos y textos se alinean en la misma retícula óptica; no reducir la zona táctil: controles de **al menos 44×44 px**.
3. Navegación principal y acciones críticas muestran **etiquetas textuales**; ningún icono ambiguo sustituye por sí solo «Registrar gasto», «Liquidar» o «Compartir». Todo botón solo-icono lleva nombre accesible (`aria-label` en el control); los SVG decorativos se ocultan a lectores de pantalla.
4. Iconos de estado nunca comunican éxito, exceso o advertencia solo mediante color. Mantener contraste, grosor y legibilidad en modos claro/oscuro y a 360–430 px.
5. Las transiciones de iconos pueden usar Motion si tienen semántica (selección, adición, confirmación, cambio de contexto), respetando `MOTION.md` y `prefers-reduced-motion`. Evitar morphs ornamentales continuos.
6. Importar componentes SVG individuales con tree shaking, sin cargar icon fonts o sets completos; fijar versiones y registrar avisos de licencia en el repositorio cuando correspondan.

**Gate visual:** F0-a enseña iconografía en los seis mockups; F0-b entrega un inventario mínimo renderizado en navegación, categorías y Expense Flow; cada slice de P0 incluye sus iconos y estados **a la vez que su funcionalidad**, no en un supuesto pulido posterior. Se rechaza una pantalla con placeholders de iconos, emojis sustitutos o iconografía inconsistente.

### 6.2 Exploración F0-a — corta y concreta

Tres variaciones **estáticas de la misma pantalla Inicio**, con los **mismos datos**, cada una a **390 px móvil y 1440 px escritorio**:

- **A — Warm Editorial:** titulares expresivos y visualización protagonista.
- **B — Quiet Precision:** mayor densidad, calma y legibilidad.
- **C — Bold Utility:** captura directa, cifras más protagonistas y controles claros.

El objetivo es elegir dirección, no construir seis aplicaciones. Una revisión de ambas personas selecciona una y documenta 5–10 reglas en `DESIGN.md`, **incluyendo el tratamiento de iconografía**. **F0-a no incluye motion clips, backend, landing ni benchmark formal**. Las tres variantes usan también **el mismo miniestado de meta** (p. ej., ahorro de viaje), evitando diseñar un dashboard que luego no tenga lugar para una función P0.

### 6.3 Mobile-first y excelente en desktop

**Móvil:** revisar 360, 390 y 430 px, safe areas iOS, teclado virtual, menú inferior, objetivo táctil ≥44×44, acceso continuo a «Agregar», contexto inequívoco, scrolling con gestos naturales y recuperación de errores. Las acciones frecuentes quedan al alcance de una mano donde sea razonable.

**Escritorio:** revisar 1024 y 1440 px y pantallas anchas; sidebar o rail, columnas editoriales asimétricas, panel de detalle contextual, navegación teclado/mouse, hover/focus consistentes, contenido bien limitado y mayor densidad útil. **No** ampliar mecánicamente la UI móvil. La app debe sentirse diseñada para escritorio aunque la lógica móvil sea prioritaria.

**Estados equivalentes en los dos formatos:** sin movimientos, sin grupo, **sin presupuesto**, con presupuesto, **sin metas, con metas, meta completada y retiro rechazado**, exceso, datos extremos, error, loading, latencia, reduced motion, dark, muchos movimientos, textos largos, permisos denegados. Son parte del diseño y de la aceptación.

### 6.4 Experiencias insignia S1–S5 — integradas con datos reales en MVP-1

**S1 — The Context Transition** (nombre de interacción, visualmente asociada a Juntia). Al cambiar Yo ↔ Nosotros, la composición y métricas se transforman con layout compartido, manteniendo continuidad, separación de permisos y títulos claros. Evitar flashes de datos de otro contexto y animar únicamente después de recibir información apropiada.

**S2 — The Expense Flow.** CTA accesible → bottom sheet o modal adaptado a viewport → importe protagonista y controles ergonómicos → selección explícita de contexto/pagador/reparto → guardar con estado pendiente/éxito/error → transición al listado actual. Confirmación discreta y deshacer solo cuando sea seguro; un gesto genera una transacción (idempotencia). Objetivo típico <10 s.

**S3 — The Spending Story** (evolución de Budget Story). **Sin presupuesto:** mostrar gasto acumulado por tiempo, categorías, comparación si hay datos y una historia visual descriptiva; jamás mostrar alerta de exceso, cero ficticio o proyección sin base. **Con presupuesto:** sumar límite, consumido, desviación y ritmo; comunicar sobrepaso con texto, forma y color. El mismo componente adapta su narrativa, no crea una pantalla castigo para quien no planifica.

**S4 — The Shared Balance.** Animación elegante de quién pagó, a quién corresponde consumo y qué saldo queda; una liquidación transforma de manera continua el balance mostrado **sin disminuir el gasto del grupo**. Se evita representar ganadores/perdedores entre pareja; números finales legibles y verificables, no escondidos por partículas.

**S5 — The Goal Journey.** Una meta personal o compartida muestra progreso en una composición editorial cuidada, con iconografía propia, aportes de cada participante y movimiento intencional al registrar un aporte o vincular una compra. **No** se presenta el ahorro como gasto, ni como saldo bancario verificado. Si la meta disminuye por un uso, la visualización explica qué se logró y cómo se utilizó el dinero, sin una animación de «pérdida». Es una interacción compacta dentro de la pantalla de metas; no requiere un nuevo micrositio ni un motor 3D.

**Gate de cada experiencia:** funciona con datos persistidos y estados negativos; se comprueba en 390/1440, teclado y pantalla táctil, reduced motion, errores de red, números largos, carga lenta y refrescos. Un screenshot bonito no basta; guardar/repartir/liquidar debe operar realmente.

### 6.5 MOTION.md obligatorio desde F0-b

`MOTION.md` es un artefacto de primera clase junto a `DESIGN.md`; contiene:

1. Principios de movimiento y jerarquía: feedback, continuidad, emoción y límites.
2. Tokens: `instant` ~90–140 ms; `standard` ~180–260 ms; `expressive` ~350–550 ms; `spring` por física moderada; `stagger` ~30–55 ms para grupos breves.
3. Especificación de S1–S5: estados, entrada/salida, gestos, tiempos, interrupciones, errores y fallback sin movimiento.
4. Presupuesto de rendimiento: preferir transform/opacity; medir en móvil de gama media; no animaciones continuas ni canvas/WebGL en dashboards.
5. Accesibilidad: `prefers-reduced-motion`, foco preservado, lectura asistida, números finales en DOM, no ocultar validaciones tras efectos.
6. Rúbrica de QA: fluidez, continuidad, intención, comodidad y coherencia desktop/móvil; clips internos de los flujos **implementados**, no obligación en F0-a.

Motion for React para gestos y layout; CSS para feedback simple; View Transitions solo donde compatibilidad y coordinación con Motion funcionen. React Bits en elementos específicos con licencia revisada. GSAP/Lenis **solo eventualmente para la landing posterior**, no para el gasto diario. Nunca dos librerías compitiendo por un mismo nodo.

### 6.6 Herramientas y criterio de selección

| Herramienta | Uso | Restricción |
| --- | --- | --- |
| Tailwind + tokens + shadcn/Radix | Base accesible y personalizable | No conservar aspecto genérico por defecto |
| Motion for React | S1–S5, gestures/layout/presence | Cada motion debe explicar estado |
| CSS propio | Hover, focus, transiciones simples | Mantener perceptible en pantallas táctiles |
| SVG propio/visx/Recharts | Visualizaciones financieras | Texto y alternativa accesibles |
| React Bits | Efectos acotados, muy personalizados | Revisar licencias; no WebGL continuo en dashboard |
| Taste Skill v2 | Landing/portfolio posterior | No dirige dashboards internos |
| Impeccable + emil-design-eng | Dirección/UI y auditoría de motion | Aplicar skills relevantes, no todos siempre |

### 6.7 Criterio subjetivo, pero verificable de aprobación «wow»

Antes de dar por lanzado MVP-1, ambos usuarios prueban en móvil y escritorio las experiencias S1–S5, **incluida la meta compartida**, usando datos reales; cada uno describe por separado qué es claro, qué impresiona y qué estorba. El objetivo es que **ambos digan que se ve y se siente excelente sin sacrificar velocidad**. Feedback humano documentado + fallos concretos corregidos; esto no sustituye a tests financieros ni promete premio.

## 7. Arquitectura y datos

### 7.1 Estrategia técnica

**Monolito modular Next.js/TypeScript**; sin microservicios ni monorepo obligatorio en P0. Separar dominio financiero, acceso a datos, UI y conectores de terceros para permitir evolución sin reescritura.

| Capa | Propuesta |
| --- | --- |
| App | Next.js App Router + React compatible + TypeScript strict |
| Rendering | Server Components donde aporten, client components para experiencias interactivas |
| UI | Tailwind + tokens propios + shadcn/ui/Radix personalizado |
| Formularios | React Hook Form + Zod; validación repetida en servidor |
| Estado | TanStack Query solo para caché cliente pertinente; optimistic UI donde haya rollback claro |
| Persistencia | Supabase PostgreSQL con RLS y migraciones versionadas |
| Auth | Supabase Auth, cookies/sesiones seguras |
| Archivos | Supabase Storage privado (P1) |
| IA | Adaptadores en servidor con secrets fuera del cliente |
| PWA | Manifest y estrategia de service worker seleccionada tras prueba con la versión real de Next; no fijar Serwist sin validar bundler |
| Deploy | Vercel Hobby **solo uso personal no comercial**; revisar plan antes de SaaS |
| CI | lint, typecheck, unit de dominio, integración RLS, build y pocos E2E smoke |

Verificar compatibilidad exacta de la versión estable de Next, React, Motion y estrategia PWA **durante bootstrap**; registrar versiones fijadas y lockfile. React 19.3 introdujo estabilidad de View Transitions, pero el enrutador y los navegadores deben validarse para cada caso.

### 7.2 Estructura propuesta

```text
src/
  app/                    # rutas, layouts, errores y carga
  features/
    auth/
    expenses/
    groups/
    budgets/
    goals/
    activity/
    insights/
    demo/               # P1: demo pública aislada, después de MVP-1
  domain/
    money/                # Money, moneda, escala y redondeo
    transactions/         # reglas por tipo y validación
    allocations/          # partes y porcentajes
    balances/             # deuda y liquidaciones
    budgets/              # atribución y cálculo
    goals/                # aportes, saldo, uso y cero doble conteo
  components/
    ui/                   # primitivos accesibles
    finance/              # SVG, indicadores y gráficos
  lib/
    db/
    supabase/
    security/
    analytics/
    ai/                 # posterior, no dependencia P0
  styles/tokens.css
supabase/
  migrations/
  tests/rls/
docs/
  adr/
  research/
  design/
```

**Regla de dependencia:** `domain` no importa componentes React ni SDK de IA, Supabase o Vercel. Las operaciones persisten en transacciones del servidor y devuelven objetos normalizados y validados.

### 7.3 Modelo relacional inicial

| Tabla | Propósito | Restricción notable |
| --- | --- | --- |
| `profiles` | Preferencias y datos mínimos | Propiedad por `auth.uid()` |
| `groups` | Tipo, moneda, zona horaria, creador | `couple` ≤ 2 miembros activos |
| `group_members` | Miembros, rol, fechas y estado | Membresía como autoridad |
| `group_invitations` | Destino, token hash, caducidad | Aceptación atómica y de un uso |
| `categories` | Catálogo canónico del sistema P0 | Categorías propias P1 |
| `transactions` | Gasto/ingreso/liquidación, fecha, autor, moneda | Scope privado **XOR** grupo |
| `transaction_allocations` | Porción exacta asignada a cada miembro | Total = importe del gasto; cada miembro válido |
| `budgets` | Límite **opcional** por contexto, categoría, periodo y moneda | Ausencia ≠ cero; una configuración activa por clave |
| `savings_goals` (P0) | Meta privada XOR grupal, nombre, importe objetivo, moneda, fecha opcional y estado | RLS por dueño o membresía; balance derivado, nunca negativo |
| `goal_ledger_entries` (P0) | Aporte, retiro propio o uso enlazado a transacción | Registro inmutable/auditado, actor, monto positivo, tipo, funding mode si es aporte, idempotencia; links válidos |
| `goal_usage_allocations` (P0) | Importe de un uso de meta consumido de aportaciones disponibles por miembro | Suma exacta = uso total, autorización y balance disponible por aportante |
| `goal_usage_confirmations` (P0) | Aprobación del otro integrante cuando se usan aportes ajenos | No confirmar = no ejecutar uso compartido sensible |
| `audit_events` | Autor, cambio y entidad, metadata mínima | Sin edición directa desde cliente |
| `member_history_snapshots` | Resumen histórico mínimo de exintegrante | Solo propietario; sin datos de terceros |
| `idempotency_records` | Control de repetición por intención | Clave única acorde al actor/acción |
| `recurring_rules` (P1) | Recurrentes | Instancias sin duplicados |
| `attachments` (P1) | Recibos privados | Política por transacción y estado de membresía |
| `ai_insights` (P1) | Resultados estructurados/versionados | Alcance, consentimiento, expiración |
| `refunds` (P1) | Ajustes parciales vinculados | Nunca reembolso huérfano |

**Contrato por tipo:** en P0 `expense` puede ser privado o de grupo; `income` es privado; `settlement` es solo grupal, entre dos miembros y sin categoría presupuestal. `goal_ledger_entries` pertenecen al motor de metas y NO se insertan como gastos ficticios en `transactions`; `goal_usage` referencia un gasto legítimo existente o creado atómicamente. `payer_user_id` aplica a gastos; `from_user_id/to_user_id` aplica a liquidaciones. Si se utiliza una única tabla con columnas opcionales, CHECK constraints fuerzan combinaciones legales; también es válida la separación física de liquidaciones si reduce ambigüedad. Documentar la decisión antes de migrar.

**Operaciones críticas:** creación de gasto+allocations, aceptación de invitación, corrección+auditoría, liquidación, **aporte/retiro y uso de meta con gasto enlazado** deben ser transacciones atómicas. El cliente no puede suministrar una lista de participantes que no pertenezcan al grupo. Todas las escrituras validan ownership, membresía, tipo, moneda y fecha en servidor/SQL; RLS es última barrera, no sustituto de dominio.

### 7.4 Privacidad, autorización y demo

- RLS en todas las tablas expuestas y buckets privados. `USING` y `WITH CHECK` acordes a propiedad/membresía, no solo `TO authenticated`.
- No autorizar con `user_metadata` editable; no exponer keys privilegiadas en `NEXT_PUBLIC_*`; minimizar JWT stale claims.
- Vistas de reporte con `security_invoker` (cuando aplique); evaluar funciones privilegiadas caso por caso, sin `SECURITY DEFINER` por conveniencia.
- Metas privadas: solo propietario. Metas compartidas: membresía activa + autorización sobre aportes/uso; **no exponer metas privadas vía agregados o actividad compartida**. Un miembro no puede declarar aportes de otro.
- Nunca filtrar datos de privacidad solo en frontend: probar acceso directo por cliente autenticado de otro usuario.
- Al abandonar grupo, exmiembros no tienen lectura del grupo ni de sus archivos; solo su snapshot personal seguro si está implementado.
- Telemetría sin importe, comercio, notas, nombre propio, token o identificadores financieros sensibles; consentimiento/controles documentados.
- **Demo pública posterior al MVP-1** con fixtures estáticas aisladas de producción, sin credenciales ni datos financieros reales; las fixtures internas de F0 y QA nunca se confunden con persistencia real.
- Exportación y eliminación de datos con reglas claras; copia de seguridad externa cifrada y restauración de prueba antes del uso real de largo plazo.

### 7.5 Persistencia, PWA y confiabilidad

En P0, la web requiere conexión para guardar movimientos. Se puede cargar una interfaz demo y estados sin red, pero **no** prometer registro offline antes de una cola de sincronización segura.

Para P1 offline: operaciones con clave idempotente; cola local cifrada o protegida en la medida posible; reintentos seguros; orden, conflictos, cierre de sesión y expulsión de grupo explícitos; un gasto capturado sin red permanece «pendiente de sincronización», no se muestra como contabilizado en servidor.

Operación en niveles gratuitos: la suspensión por inactividad de Supabase Free es posible; no usar un «ping semanal» como garantía. Monitorizar avisos, practicar recuperación y considerar un plan superior cuando la app tenga uso relevante. Vercel Hobby no se utiliza para operación comercial. Limitar almacenamiento, adjuntos y consultas desde el principio.

## 8. Insights y oportunidades — futuro desacoplado

### 8.1 Primero datos confiables, no IA

El MVP-1 muestra agregados **deterministas**: gasto registrado por periodo/contexto, categoría, consumido por miembro, saldos netos y estado de presupuesto *cuando exista*. El historial ya es útil sin presupuestos ni sugerencias. En particular, no construir un motor de recomendaciones durante F0 ni durante los flujos críticos de pareja.

### 8.2 Presupuesto sugerido después del uso real

**DEC-R01-S:** con suficiente historial, ofrecer un **borrador voluntario** de presupuesto por categoría basado en datos reales, con periodo, método, intervalos y limitaciones. No autoactivar ni recurrir a LLM para hacer el cálculo oficial. Si hay un solo mes atípico, mostrar cautela o no sugerir importe. Permitir «Ver propuesta», «Editar», «Ahora no» y «No volver a sugerir».

### 8.3 IA posterior, privada y verificable

Gemini, Jev u otros modelos son opcionales. El código calcula cifras; la IA clasifica o explica señales basadas en agregados con consentimiento, sin acceder por defecto al historial privado completo. Resultados estructurados y validados, con fallback sin IA, cuota global y privacidad por contexto. No decir «te alcanza» por un descuento ni porque haya presupuesto restante (DEC-R17).

### 8.4 Price intelligence como línea de investigación separada

**No implementar para MVP-1:** adaptadores de supermercados, scrapers, matching SKU, históricos de precios, Search Grounding, APIs de Mercado Libre, restaurantes, ofertas Hot Sale y notificaciones. Todo vive en `docs/research/oportunidades.md`: hipótesis, cobertura por tienda, fuentes permitidas, permisos legales, riesgos, experimento de 10–20 artículos y arquitectura eventual. **Que una web sea pública o `robots.txt` permita una ruta no equivale a licencia de reutilización comercial.** Priorizar APIs y acuerdos oficiales; evaluar scraper solo si los términos lo permiten.

**Única entrada en roadmap:** «Spike controlado de precios, tras cuatro semanas consecutivas de uso estable de MVP-1 por ambos usuarios». El spike requiere permiso/fuente verificable y no altera métricas financieras centrales.

## 9. Herramientas, skills y gobierno del diseño con Claude Code

**Jerarquía:** Documento maestro v1.1.1 congelado → ADRs/contratos de dinero → `DESIGN.md` y `MOTION.md` aprobados → especificaciones del slice → sugerencias de skills. Un skill no es director de arte del proyecto y no cambia el alcance sin aprobación.

| Herramienta | Función en el ciclo | Uso inicial |
| --- | --- | --- |
| Impeccable | Explorar, criticar, documentar y pulir el producto interno | F0-a/F0-b y cada pantalla P0 |
| emil-design-eng | Evaluar principios de interacción, curvas y animaciones | F0-b y cada S1–S5 |
| Playwright CLI | Abrir UI real, verificar viewports, revisar screenshots/clips | Durante todo el MVP |
| web-design-guidelines | A11y, responsive, formularios, foco y navegación | Gate por slice |
| Supabase/Postgres best practices | Schema, índices, transacciones y RLS | Datos reales |
| Taste Skill v2 | Diseño editorial de landing/caso de estudio | **Después** del primer uso privado |
| React Bits | Base seleccionada de microefectos, siempre adaptada | Solo si mejora una interacción concreta |

Usar versiones, comandos y dependencias fijadas tras inspeccionar documentación oficial, no instalar todas las skills permanentemente. Consultar `https://github.com/pbakaus/impeccable`, `https://motion.dev`, `https://github.com/microsoft/playwright-cli`, `https://github.com/vercel-labs/agent-skills`, `https://github.com/supabase/agent-skills`, `https://github.com/Leonxlnx/taste-skill` y `https://github.com/DavidHDev/react-bits` antes de instalación.

**Forma de trabajar sin sobrecarga:** PRs pequeños y demostrables. `CLAUDE.md` breve con enlaces a master, `DESIGN.md`, `MOTION.md` y ADRs. Cada slice debe describir: comportamiento real, reglas de autorización/dinero aplicables, diseño móvil/escritorio, motion/fallback, estados, evidencias. Ningún PR cambia branding/arquitectura en secreto. No convertir el proyecto en una cadena interminable de aprobaciones; revisión humana sólo para decisiones visuales importantes y gates reales.

## 10. Calidad y rendimiento: un MVP confiable y visualmente sobresaliente

### 10.1 Pruebas según riesgo

| Nivel | Qué cubre | Herramienta | Gate |
| --- | --- | --- | --- |
| Unitarias dominio | Money, redondeos, splits, saldos, liquidaciones, presupuestos opcionales, **ledger de metas y no doble conteo** | Vitest | **Bloqueante** |
| Base de datos/seguridad | RLS, invitaciones, idempotencia, escritura atómica, roles, acceso privado, **metas privadas/compartidas y confirmaciones** | SQL/Supabase tests | **Bloqueante** |
| Componentes | Expense Flow, reparto, presupuesto ausente, Shared Balance, **Goal Journey**, error/loading | RTL selectivo | En flujos críticos |
| Smoke E2E | Registro privado; pareja + 50/50 + liquidación; **meta individual/compartida con aportes y uso**, presupuesto activado/desactivado | Playwright | Pocos, bloqueantes |
| Visual y motion | S1–S5 reales, screenshots/clips, reduced motion, dark, móvil y desktop | Navegadores reales | **Bloqueante para cada flujo insignia** |

### 10.2 Metas cuantitativas

**Core Web Vitals:** en el p75 de experiencias reales, **LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1**. Cuando no exista tráfico suficiente, reportar métricas de laboratorio (Lighthouse / Performance panel / dispositivos físicos) como proxy y **no presentarlas como p75 medido**. Evaluar rutas reales de dashboard y captura, no solo landing. Complementar con CPU moderada, 4G, interacción táctil, listas largas y transición entre contextos.

Otros objetivos: mediana de gasto frecuente <10 s tras onboarding, ausencia de scroll horizontal en 360/390/430/1024/1440, contraste WCAG AA verificado, targets táctiles cómodos, teclado funcional, valores financieros exactos y cero fugas de datos en escenarios RLS. Lighthouse 95+ es un objetivo secundario aspiracional, **no reemplaza** las métricas anteriores.

### 10.3 Definición de terminado de cada slice MVP

**No negociable antes de aceptar el slice:**

- [ ] Flujos reales funcionan con persistencia autorizada; no mocks presentados como realidad.
- [ ] Cálculos y RLS pasan las pruebas correspondientes; lint, typecheck y build sin fallos.
- [ ] Diseño de alta calidad a **390 y 1440**, más 360/430/1024 y tamaños intermedios sin rupturas.
- [ ] Iconografía semántica presente en navegación, categorías, acciones y estados; consistente con `DESIGN.md` y accesible, sin placeholders ni emojis sustitutos.
- [ ] Animación planificada en `MOTION.md` funciona, maneja interrupciones y tiene fallback reduced motion.
- [ ] Formularios, foco, teclado virtual, error/loading/empty, light/dark si está aprobado y datos largos se ven bien.
- [ ] No aparece ningún `budget_remaining` o alerta de exceso cuando `budget === null`; **aportes y retiros de metas aparecen separados de gastos, sin falsa liquidez ni sumas duplicadas**.
- [ ] El responsable visual revisó capturas del producto funcionando y registró observaciones.

**No bloqueantes fuera de alcance:** landing de premios, demos públicas elaboradas, perfección de microefectos decorativos, E2E masivos, OCR, ofertas, IA, scrapers y experimentos de monetización. Un defecto real de accesibilidad, privacidad o usabilidad sí bloquea.

### 10.4 Release gate humano conjunto

Las pruebas internas con gastos reales empiezan desde P0-1, después de verificar autorización, cálculos y recuperación de datos de ese slice. **No requieren S1–S5 terminadas.** El gate que sigue aplica solo a declarar el lanzamiento privado completo: antes de declarar MVP-1, **ambas personas** completan el escenario US-01 a US-04, **US-18 a US-23** y S1–S5 en teléfono y desktop. El criterio de «está genial» debe reflejar una experiencia medible: tareas completadas sin explicación externa, lectura correcta de cifras, percepción de calidad y fluidez, sin fallos críticos. Registrar comentarios por separado y corregir los problemas importantes. No basta una captura de Figma o una demo fake.

> **Enmienda del 25 de noviembre de 2026** (§15.10, decisión 30). Este gate se reparte en dos hitos. La **aceptación técnica** («declarar MVP-1», 30.5) conserva la revisión de S1–S5 por las dos personas, la aprobación humana y todas las verificaciones técnicas. La **validación por uso real** (siete días consecutivos y comentarios por separado en cuatro ejes) se aplaza (30.6). El escenario US-01 a US-04 y US-18 a US-23 por las dos personas se rige por la 30.7.

## 11. Plan de ejecución — calidad visual y producto real avanzan juntos

**El orden no es «MVP feo → embellecer».** Cada vertical slice añade funcionalidad real y el tratamiento visual que merece; F0 sólo decide dirección y componentes fundacionales. La salida es un **MVP-1 premium** usable y aprobado por los dos. Las etapas siguientes expanden capacidades, no reparan deliberadamente una mala experiencia inicial.

### F0-a — Elegir dirección de arte (muy corto)

- A/B/C en **capturas estáticas** de *Inicio*, las mismas cifras y contexto, a 390 y 1440 px; presupuesto presente y ausente **no** exigen seis diseños: mostrar una variante seleccionada para confirmar ambos estados después de la decisión.
- Revisar con ambos usuarios y aprobar una dirección. Documentar decisiones en `DESIGN.md` (tokens, tipografía, layout, tono, contrastes objetivo **e iconografía**).
- **Salida:** una dirección elegida y una página de reglas; no landing, benchmark formal, clips, backend ni animaciones completas. **El mismo resumen de una meta ficticia aparece en las tres propuestas.**

### F0-b — Fundar interfaz y motion (sin retrasar funcionalidad)

- App shell móvil/escritorio con navegación y selector de contexto; fixtures tipadas de Yo/Nosotros **y una meta privada/compartida**. Elegir set de iconos principal y aplicar inventario semántico de §6.1.1.
- Expense Flow animado y reversible, estados con/sin presupuesto, 390/1440 y reduced motion; definir `MOTION.md`.
- Construir sólo los primitivos reutilizables, no todo un design system exhaustivo sin casos reales.
- **Salida:** UI de alto nivel validada y preparada para conectar al primer slice real.

### P0-1 — Cuentas y gastos privados con UI final, no placeholder

- Auth, sesiones seguras, perfiles, migraciones y RLS individual.
- Money/transactions, gastos e ingresos privados, categorías, calendario, historial y dashboard **sin presupuesto**.
- Conectar Expense Flow y app shell al servidor; empty/error/loading/móvil/escritorio desde el PR.
- **Salida interna:** una persona registra, edita y anula movimientos reales y los entiende en una UI premium; pruebas con datos reales permitidas desde este slice tras validar RLS, invariantes y recuperación básica. No esperar P0-4 para obtener feedback.

### P0-2 — Pareja y balances con visualización final

- Pareja (`couple`) de dos miembros, invitación segura, rol y membresía; límites y pruebas RLS.
- Repartos 50/50, porcentaje e importes; saldos y liquidaciones parciales, auditoría y correcciones.
- **S1 Context Transition** + **S4 Shared Balance** conectados a datos reales y revisados en móvil y escritorio.
- **Salida interna:** los dos pueden compartir, comprender y saldar sin usar otra app.

### P0-3 — Presupuestos opcionales, metas y Spending Story real

- Crear/editar/archivar presupuestos personales o grupales; sin presupuesto sigue habiendo gastos, historia, categorías y reportes.
- **S3 Spending Story** en ambos estados, sin predicción inventada; métricas y filtros por periodo.
- **Metas P0:** creación de meta individual y compartida, aportes por miembro, retiros propios, vista de progreso y **S5 Goal Journey**, reservas declarativas frente a transferencias declaradas.
- **Integridad de metas:** compra/uso vinculados de forma atómica, confirmaciones para uso de aportes ajenos y `total_destinado_neto` sin doble conteo; tests de privacidad y límites de saldo.
- Dividir en PRs cortos: primero esquema/ledger, luego UI/animación, luego enlace compra + regresión. No convertir metas en banca conectada.
- Completar la exportación y recuperación de alcance global; la protección y recuperación básica de movimientos privados ya se habilitó en P0-1 para pruebas internas.
- **Salida interna:** gastos con/sin presupuesto **y metas privadas/compartidas** son elegantes, claros y válidos; el usuario entiende gasto vs ahorro destinado.

### P0-4 — Gate privado conjunto «funcional + espectacular»

- Ejecutar tests de dinero y privacidad **incluido ledger de metas**; smoke E2E; revisar S1–S5 con datos reales y reduced motion.
- Revisar 360/390/430/768/1024/1440, teclado, safe areas, listas largas, modo oscuro según diseño aprobado y estados completos.
- Verificar CWV con medios disponibles y documentar qué no puede medirse aún en p75 real.
- **Ambos aprueban** uso diario, legibilidad, rapidez y carácter visual. **Solo aquí se declara MVP-1 lanzado**.

> **Enmienda del 25 de noviembre de 2026** (§15.10, decisión 30). P0-4 termina con la **aceptación técnica** de MVP-1, que es su declaración (30.5). La aprobación de uso diario, legibilidad, rapidez y carácter visual tras siete días de uso real es la **validación por uso real**, aplazada (30.6).

### Después de MVP-1 — Iteración de uso real y portafolio

- Observar uso conjunto real durante varias semanas y arreglar las fricciones que aparezcan.
- **MVP-2:** recurrentes, presets de captura, estadísticas mejores, sugerencia voluntaria de presupuestos cuando haya historial suficiente, **aportes programados y metas avanzadas**; priorización según evidencia.
- **MVP-3:** demo pública aislada, landing editorial, PWA más completa, case study de interacción y performance, ampliación a grupos N si la pareja lo necesita.
- **Tras cuatro semanas consecutivas de uso estable de MVP-1 por ambos usuarios:** spike controlado de fuentes y precios, descrito en `docs/research/oportunidades.md`, sin depender de MVP-2/MVP-3 ni implicar la construcción completa de un motor comercial.
- **Evolución posterior:** OCR, Gemini/Jev, alertas de supermercado/restaurantes, productos/SKU, multidivisa, offline robusto, integraciones, monetización según demanda.

> **Enmienda del 25 de noviembre de 2026** (§15.10, decisiones 28.2 a 28.4). **MVP-2** pasa a ser Planes, Recurrentes y calendario (con los presets de captura y los aportes programados) y el Presupuesto integral v1, sin liquidez. Las estadísticas mejores y la sugerencia voluntaria de presupuestos (DEC-R01-S) pasan a una spec propia de estadísticas y sugerencias, priorizada según evidencia. Después de MVP-2 sigue la hoja de ruta de la decisión 28.3. De **MVP-3** solo se mueve la ampliación a grupos N, que va detrás de esa hoja de ruta; la demo pública, la landing, la PWA y el case study no cambian.

### Backlog de la primera entrega

| Ticket | Objetivo | Tipo de evidencia |
| --- | --- | --- |
| F0-a | Tres direcciones estáticas Inicio 390/1440 **con una meta en la fixture**; selección humana | Capturas comparables + `DESIGN.md` |
| F0-b | Shell responsive, Expense Flow animado, `MOTION.md` | Interacción demo en móvil y desktop |
| P0-1a | Auth privada, RLS, modelo Money | SQL + tests de dominio |
| P0-1b | CRUD privado, actividad, dashboard sin presupuesto | Prueba con datos reales + screenshots |
| P0-2a | Grupo pareja e invitación | Tests de membresía/RLS |
| P0-2b | Repartos, liquidaciones y Shared Balance | Tests + vídeo de interacción real |
| P0-2c | Context Transition con aislamiento de datos | QA móvil/escritorio + a11y |
| P0-3a | Presupuesto opt-in y modelo de atribución | Tests de existencia/ausencia y cálculo |
| P0-3b | Spending Story con/sin presupuesto | QA visual y métricas reconciliadas |
| P0-3c | Modelo y API de metas privadas/compartidas; ledger y RLS | SQL + invariantes + US-18/19/22/23 |
| P0-3d | UI de metas + S5 Goal Journey; aportes y retiros | QA móvil/escritorio + pruebas reales |
| P0-3e | Usar meta para financiar gasto + no doble conteo | Test atómico + US-20/21/23 |
| P0-4 | Beta privada aprobada por ambos | Checklist de release + exportación |

**Regla de avance:** no esperar el «pulido final» para cada pantalla; todo slice integra diseño, motion aplicable y funcionalidad. No pedir una semana de approvals por cada botón, pero sí revisión seria de **S1–S5**. No expandir metas a banca, inversiones ni automatismos en P0.

## 12. Decisiones, riesgos y ADRs

### 12.1 Decisiones vigentes para MVP-1

| ID | Decisión | Vigencia |
| --- | --- | --- |
| DEC-R01 | **Presupuesto opcional**; ausencia distinta de cero; registro completo sin crear límite; presupuesto sugerido opt-in después | Desde F0 y esquema P0 |
| DEC-R17 | **No decir «te alcanza»** por ausencia o existencia de presupuesto sin evidencia de liquidez | Desde toda la UI |
| DEC-R09 | **Juntia es el nombre elegido del producto** y se usa en UI y documentación; verificar marca y registrar dominio antes de uso público/comercial (no bloquear MVP privado) | Desde F0 |
| DEC-V01 | Diseño premium y funcionalidad salen **en la misma primera entrega privada** | Gate MVP-1 |
| DEC-V02 | `DESIGN.md` + `MOTION.md` desde F0-b; experiencias S1–S5 forman parte de P0 | Gate visual |
| DEC-V03 | Iconografía coherente y accesible como parte del MVP: biblioteca primaria elegida en F0-b e inventario mínimo en §6.1.1 | Gate visual |
| DEC-V05 | Móvil primero y escritorio expresamente diseñado, ambos aprobados | Gate visual |
| DEC-V04 | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 en p75 real cuando sea medible | Performance |
| DEC-G01 | Metas personales y compartidas P0 con presupuesto opcional | MVP-1 |
| DEC-G02 | Aportes no son gastos ni crean deudas; retiro/uso bajo reglas y autorización | Motor financiero |
| DEC-G03 | Reservado virtual o transferido declarado; nunca saldo bancario verificado | UX + seguridad |
| DEC-G04 | `total_destinado_neto` explicable y sin doble conteo | Reportes |
| DEC-G05 | Balance de meta y progreso derivados de ledger auditable | Motor financiero |
| DEC-G06 | Autorización/RLS/idempotencia para metas y uso de aportes compartidos | Seguridad |
| DEC-S01 | Ofertas, scraping, Google y Jev están aislados en investigación, **no bloquean** MVP-1 | Roadmap futuro |

### 12.2 ADRs del motor financiero (se mantienen del maestro v1.0)

| ADR | Tema | Resolución |
| --- | --- | --- |
| ADR-001 | Contextos | Conversión privado→grupo no es toggle invisible: crear nuevo gasto compartido y anular el previo con flujo auditado |
| ADR-002 | Dinero/splits | Unidades menores ISO + algoritmo mayor residuo y desempate estable; moneda única por grupo P0. Nota de implementación: §15.10, decisión 20.8 |
| ADR-003 | Historial de miembros | Acceso grupal revocado; snapshot privado mínimo o bloquear la acción de salida/expulsión hasta existir |
| ADR-004 | Presupuestos | Grupo = gasto completo; personal = gasto privado + partes; **ambos opcionales, ausencia ≠ cero**, totales no aditivos. Nota de implementación: §15.10, decisión 22.7 |
| ADR-005 | IA | Post-MVP, consentimiento, agregados minimizados, salida validada y fallback sin modelo |
| ADR-006 | Offline | No prometer sin cola idempotente y conflictos resueltos |
| ADR-007 | Correcciones | Ajustes auditados recalculan balances; liquidaciones inmutables. **Enmienda:** se pueden anular con auditoría, nunca editar ni borrar (§15.10, decisión 20.11) |
| ADR-008 | Demo | Pública posterior, exclusivamente fixtures aisladas sin acceso a finanzas reales |
| ADR-009 | Planes | Uso personal no comercial en hosting Hobby; revisar licencia/plan antes de actividad comercial |
| ADR-010 | Metas | Ledger auditable separado de consumo; usos enlazados a gasto, sin doble contabilización; confirmación para aportes ajenos. Notas de implementación: §15.10, decisiones 22.13 y 22.17 |

### 12.3 Riesgos y mitigaciones

| Riesgo | Cómo se manifiesta | Acción |
| --- | --- | --- |
| **Proyecto interminable** | Scrapers, IA, OCR y landing desvían el MVP | Gate estricto: investigación no entra en backlog P0 |
| **MVP funcional, pero genérico** | Se entrega la UI como CRUD convencional | S1–S5, `DESIGN.md`, `MOTION.md` y aprobación visual son P0 |
| **MVP bello, pero incorrecto** | Dinero, repartos, permisos o liquidaciones fallan | Tests críticos + SQL RLS + scenario real de pareja |
| **Presupuesto obligatorio encubierto** | Dashboard interpreta `null` como cero | DEC-R01 + US-01/04/13 y tests visuales |
| **Sensación falsa de liquidez** | Alertas «te alcanza» por presupuesto | DEC-R17 y copy audit |
| **Experiencia desktop inferior** | Tarjetas móviles estiradas | Composición responsive específica y gate 1440 px |
| **Motion que bloquea la tarea** | Gestos lentos, layout shift, mareo | Reduced motion, budgets de duración y medición |
| **Nombre ya utilizado por terceros** | Juntia coincide con nombre encontrado en otra categoría de gestión comunitaria y dominios principales ocupados | Marca Juntia elegida; investigar registro/viabilidad antes de actividad pública o comercial |
| **Datos privados expuestos** | RLS incorrecta, telemetría con importes | Tests negativos; minimización de datos |
| **Pérdida de datos** | Errores de persistencia/free tiers | Idempotencia, exportación y recuperación probada |
| **Metas mal contabilizadas** | Doble conteo, ahorro tratado como gasto o saldo negativo | DEC-G01..G06, ledger, pruebas US-18..23 |

### 12.4 Fuera de la ruta crítica

No impedir MVP-1 por dominio, páginas de marketing, premios, métricas del mercado, precio de Scraping APIs, elección de LLM, proveedores de ofertas, habilidades de Jev, investigación de supermercados o perfeccionamiento de mockups no conectados a flujos reales. **Sí detener operaciones que comprometan seguridad, dinero, integridad, accesibilidad básica o la calidad de S1–S5 y de las metas aprobadas**.

## 13. Cómo arrancar con Claude Code

El primer PR realiza **solo F0-a**; el segundo, F0-b. **No desarrollar toda la app demo antes de implementar la funcionalidad real.** Los tickets posteriores son vertical slices que entregan diseño+motion+comportamiento y avanzan hacia el release privado.

### Prompt de F0-a

> Lee íntegramente `docs/JUNTIA_MASTER.md`, en especial DEC-R01/DEC-R17, §6 y §11. Inspecciona el repositorio antes de editar. Propón **tres direcciones de Inicio** dentro del territorio visual Warm Editorial Finance, usando **los mismos datos** (incluyendo miniestado de meta) y capturas estáticas a 390 y 1440 px. No construyas tres apps ni grabes animaciones; no añadas Supabase, Auth, Gemini, Jev, scraping, landing ni demo pública. Cuida legibilidad financiera, personalidad de autor, **iconografía visible y coherente**, tratamiento sin presupuesto, densidad desktop y viabilidad mobile-first. Usa Impeccable para crítica visual. Entrega las seis capturas verificables, una tabla pequeña de pros/contras y `DESIGN.md` propuesto; **no declares ganadora por tu cuenta**. Reporta solo comandos y validaciones ejecutados realmente.

### Prompt de F0-b (después de selección humana)

> Implementa shell mobile-first **y composición desktop original**, Expense Flow animado, fixtures tipadas y los estados con y sin presupuesto siguiendo `DESIGN.md`, **incluido su sistema de iconos, categorías y estados**; crea `MOTION.md` con tokens, S1–S5 y fallback reduced motion. Verifica 390/1440 y teclado móvil. No conectar aún backend, ni crear landing, demo pública, scrapers, OCR o chat IA. El resultado debe ser un prototipo pequeño que **sirva de base directa para el primer slice real**, no una segunda app descartable.

### Regla para los PRs de producto

Cada PR posterior debe demostrar: **la feature funciona con datos reales y permisos correctos; se ve excelente en móvil y escritorio, con iconografía semántica consistente; el motion relevante tiene sentido y fallback; se probaron invariantes y se adjuntaron capturas reales**. No aceptar un PR solo por tests verdes ni solo por screenshots bonitos. Review humano en las decisiones de dirección e interacciones insignia; el resto avanza sin burocracia excesiva.

## 14. Referencias, trazabilidad y estado

**Fuente de verdad de producto:** este documento v1.2 consolidado (erratas de bootstrap conservadas; metas y marca integradas). Hereda las reglas contables, de privacidad y arquitectura del documento maestro v1.0 y formaliza DEC-R01, DEC-R17, el estándar visual simultáneo y el nuevo roadmap.

**Investigación fuera del plan MVP:** `docs/research/oportunidades.md` (precios, scraping, supermercados, Merchant API/Search Grounding, Jev, restaurantes y campañas); `docs/research/competidores.md` (Tricount, Roonda, SplitRound, Pillelo, Priceo y referencias de diseño). **Las afirmaciones de competidores y proveedores necesitan revalidarse antes de decisiones comerciales**; ninguna es premisa obligatoria de un MVP financiero privado.

**Referencias oficiales para implementación (verificar versión/licencia al usar):**

- Motion: https://motion.dev/
- Impeccable: https://github.com/pbakaus/impeccable
- Taste Skill: https://github.com/Leonxlnx/taste-skill
- React Bits: https://github.com/DavidHDev/react-bits
- Supabase RLS: https://supabase.com/docs/guides/api/securing-your-api
- Supabase skills: https://github.com/supabase/agent-skills
- React View Transitions: https://react.dev/blog/2026/09/09/react-19-3
- Playwright CLI: https://github.com/microsoft/playwright-cli
- Web performance: https://web.dev/articles/vitals
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Phosphor Icons: https://github.com/phosphor-icons/react (MIT)
- Tabler Icons: https://github.com/tabler/tabler-icons (MIT)
- Lucide: https://lucide.dev/license (ISC)
- Iconoir: https://iconoir.com/docs/faq (MIT)

### Registro de cambios v1.1 vs v1.0

1. **MVP-1 combina funcionalidad real y experiencia visual premiable** en un único gate privado; se eliminó la idea de «primero funcional, después bonito».
2. **DEC-R01:** presupuestos opt-in, ausencia ≠ cero; estados con/sin presupuesto especificados en onboarding, consultas, dashboard y visualizaciones.
3. **DEC-R17:** no afirmar capacidad de compra o liquidez por un límite restante.
4. **Cuatro interacciones insignia:** Context Transition, Expense Flow, Spending Story (con/sin presupuesto) y Shared Balance; todas parte del MVP-1.
5. `MOTION.md` es obligatorio junto a `DESIGN.md` desde F0-b.
6. **F0 dividida en a/b**: tres direcciones estáticas 390/1440 y después shell + Expense Flow; las otras experiencias se integran en slices con persistencia real.
7. **Rendimiento**: LCP/INP/CLS en p75, con diferenciación entre datos reales y mediciones de laboratorio.
8. **DEC-R09 (decisión histórica de v1.1, sustituida en v1.2):** nombre provisional sin bloquear MVP privado; ahora el nombre elegido es Juntia, pendiente de verificación marcaria prepublicación.
9. **IA y ofertas** aisladas en investigación, con un solo spike de precios tras cuatro semanas consecutivas de uso estable de MVP-1.
10. **Gate de calidad conjunta:** aprobación real por ambos usuarios en móvil y escritorio, sin depender de landing ni caso de estudio.

**Estado:** listo para F0-a. Correcciones finales de bootstrap: DEC-V05 desktop, ventana única de cuatro semanas para el spike, y uso interno permitido desde P0-1 sin aplicar gate de lanzamiento. No iterar documentos por mejoras cosméticas. Este documento no afirma que existan un esquema SQL desplegado, una implementación probada ni un derecho de scraping adquirido.

### Actualización puntual v1.1.1 — iconografía

- Se identificó que v1.1 **no imponía iconografía** de forma explícita. §6.1.1 introduce DEC-V03, biblioteca primaria elegida durante F0-b, inventario mínimo y reglas de accesibilidad.
- Se incorporó la revisión de iconos a F0-a, F0-b, prompts y definición de terminado. **No amplía el alcance funcional ni retrasa el MVP**, formaliza calidad visual que ya era obligatoria.


### Actualización de producto v1.2 — Juntia y metas

- **Nombre elegido:** Juntia (antes Ronda), visible en F0-a, interfaz y documentos. Sin afirmación de exclusividad marcaria, adquisición de dominio ni lanzamiento público. Si el repositorio ya se creó con el nombre `ronda`, renombrar repo **no es requisito** para empezar; evitar borrar historial.
- **P0-3 amplía planificación:** metas personales y compartidas con aportes reales registrados, retiro permitido, uso de fondos vinculado a gasto y experiencia premium S5.
- **Contabilidad no duplicada:** gastos de consumo, aportaciones a metas, retiros y gastos financiados con metas se presentan por separado; `total_destinado_neto` expresa planificación, no saldo bancario.
- **F0-a sigue igual de acotada:** 3 diseños × 2 viewports; añade una meta a las fixtures, no nuevas pantallas ni clips.
- **IA, scraping, descuentos y automatización de aportes siguen fuera del MVP-1** y en la investigación desacoplada.

## 15. Actualización v1.3 — dirección visual elegida y decisiones P0 cerradas

**Fecha:** 2 de noviembre de 2026. Esta sección **registra** decisiones ya tomadas y aprobadas por los dos fundadores durante la fase de diseño; no introduce decisiones nuevas. Donde contradiga al cuerpo v1.2 del documento, **manda esta sección**.

El paquete de diseño completo está en `docs/design/` (importado desde el proyecto de Claude Design; ver `docs/design/README.md`). El documento operativo es `docs/design/HANDOFF_CLAUDE_CODE.md`.

### 15.1 Estado de F0-a y F0-b

**F0-a cerrada; F0-b cerrada en especificación; implementada y en producción, pendiente de la aceptación humana de P0-1 (nivel B).** No escribir «F0-b cerrada» a secas en ningún documento del repositorio. *Constancia:* hasta el PR de 005-T109 decía «F0-b cerrada en especificación, pendiente en implementación».

- **F0-a cerrada.** La exploración visual se hizo en Claude Design y recorrió las direcciones A→J antes de llegar a tres finalistas (I1 Salvia & Durazno, I2 Bosque & Arena, I3 Piedra & Coral). **Dirección elegida: I2 · Bosque & Arena.** Queda sin efecto la tripleta A/B/C de §6.2 (Warm Editorial / Quiet Precision / Bold Utility), que describía una exploración que no es la que se ejecutó.
- **F0-b cerrada en especificación.** El sistema de diseño, los componentes, el motion y las especificaciones responsive están entregados como `docs/design/DESIGN_SYSTEM.md`, `COMPONENT_SPECIFICATIONS.md`, `MOTION_SYSTEM.md` y `RESPONSIVE_SPECIFICATIONS.md`. Estos archivos cumplen el papel que §6.1/§6.5 asignaban a `DESIGN.md` y `MOTION.md`; **no se crearán documentos con esos nombres**. La dirección **I2 · Bosque & Arena está elegida en firme y no se reabre.**
- **F0-b, implementación** (estado al 2 de diciembre de 2026: implementada y en producción; pendiente de la aceptación humana de P0-1, en el nivel B; viñetas de abajo). De los entregables **ejecutables** que §11 asigna a F0-b, la 001 (aceptada el 4 de noviembre de 2026) **entregó** el app shell móvil y de escritorio con navegación y selector de contexto, y los primitivos reutilizables. El Expense Flow animado y reversible con estados con y sin presupuesto, y las fixtures tipadas de Yo/Nosotros y de una meta privada o compartida, los **entregó P0-1** y están en producción. *Constancia:* antes decía «**Faltan**» esos dos entregables. Se reparten entre dos especificaciones (decisión de los fundadores del 3 de noviembre de 2026, §15.10): la **001** produce el app shell con navegación y selector de contexto y los primitivos; la especificación de **P0-1** produce el Expense Flow, ya conectado al servidor. Las fixtures tipadas dejan de ser un entregable de **interfaz** —la 001 muestra estados vacíos diseñados—, pero **siguen siendo obligatorias** como dataset dorado de pruebas, con responsable y fase por slice en §15.10 («Dataset dorado»). F0-b se cierra cuando la 001 y la especificación de P0-1 estén aceptadas.
- **Fase actual: P0.** Las reglas de `AGENTS.md` y `CLAUDE.md` que congelaban el trabajo en F0-a quedan actualizadas en consecuencia. `prompts/F0-A.md` se conserva en `prompts/archive/` como registro histórico y **no es ejecutable**.
- **Pendiente real:** la especificación **001 quedó aceptada el 4 de noviembre de 2026** (decisión 12; `specs/001-frontend-foundation/evidence.md`, «Aceptación de la 001»). El scaffold, el app shell con navegación y selector de contexto y los primitivos ya existen. Para cerrar F0-b faltaba lo que va a P0-1: el Expense Flow conectado al servidor, las fixtures tipadas y las verificaciones heredadas de la decisión 12. **Desde el 2 de diciembre de 2026** el Expense Flow y el dataset dorado están implementados y en producción, y las verificaciones heredadas tienen su salida o su traslado (005, inventario heredado). Lo pendiente es la aceptación humana de P0-1 (002-T103), en el nivel B. Vale la frase de arriba, sin escribir «F0-b cerrada» a secas.
- **P0-3 implementada y en producción; su aceptación espera la salida interna de los fundadores (004-T084).** Los cinco PR de la especificación 004 (#66, #67, #68, #69 y #71) y los ajustes posteriores (#77 a #82, decisión 23) están en `main` y en producción. El PR documental de cierre (004-T085) reconcilia los documentos con las decisiones 23 a 25. **`[PENDIENTE T084]`** Texto de aceptación preparado, **sin marcar** hasta que los fundadores hagan la salida interna: «**P0-3 quedó aceptada el ___ de noviembre de 2026** (salida interna de los dos fundadores con sus cuentas reales, 004-T084: ___; `specs/004-presupuestos-y-metas/evidence.md`, «Cierre de P0-3»). Lo siguiente es P0-4, el gate privado conjunto de MVP-1 (especificación 005).» Mientras no se complete, P0-3 **no** está aceptada y P0-4 no la da por cumplida (FR-001 de la 005). **Cierre documental del 2 de diciembre de 2026 (005-T003; F132-8):** 004-T084 queda «TRASLADADA (decisión 31) — uso real (nivel B)» («Sí, al nivel B», 1 de diciembre de 2026) y 004-T085 se cierra documentalmente con ese traslado. **La aceptación humana de P0-3 no se da por superada:** sigue en el nivel B, y el texto de aceptación de arriba sigue sin marcar hasta la salida interna. Desde el 1 de diciembre de 2026, FR-001 de la 005 se cumple con 005-T001 y 005-T003 (decisión 31).
- **P0-1 (especificación 002) y P0-2 (especificación 003): cerradas documentalmente el 2 de diciembre de 2026** (005-T103; aplicación del precedente de 004-T085, F132-8). Su implementación está en `main` y en producción, y sus verificaciones técnicas tienen salida en sus `evidence.md` y en la de la 005. **La aceptación humana de cada una no se da por superada:** la de P0-1 (002-T103, SC-012) y la de P0-2 (003-T073) quedan «TRASLADADA (decisión 31) — uso real (nivel B)» (F131-22). Por eso **F0-b sigue sin escribirse «cerrada» a secas**: se cierra cuando la especificación de P0-1 esté aceptada, y su aceptación humana es del nivel B. Lo mismo vale para P0-3 (arriba).
- **MVP-1 declarado (aceptación técnica, nivel A) el 2 de diciembre de 2026** (la fecha de la aprobación; la declaración rige con el merge de este PR, 005-T109). Etiqueta `mvp-1-2026-11-29`, SHA candidato **`2a99a3e`** (005-T076). **Aprobación de los fundadores de la declaración (005-T109; FR-082), el 2 de diciembre de 2026:** a la pregunta «T109 pide que ustedes dos aprueben la declaración de MVP-1 (aceptación técnica, nivel A, para uso privado; nada de antes del uso real, B ni C se da por superado). ¿Aprueban declarar MVP-1?», respondieron, literal: «Sí, aprobamos». Es distinta de las firmas de la checklist de release (005-T108: los dos fundadores y el gestor, el 2 de diciembre de 2026; PR #132, merge `f99d99d`) y de la revisión adversarial. **Qué significa** (30.5, 31.1 y 31.6): una **aceptación técnica para uso privado** de los dos fundadores. **No autoriza a abrir Juntia al público:** eso exige el nivel C completo y una decisión expresa de los fundadores. Las verificaciones trasladadas **no se dan por superadas** (31.5).
  - **Equivalencia del despliegue (31.8):** `git diff --name-only 2a99a3e f99d99d` lista 29 archivos, todos `.md`, sin código, configuración, migraciones ni pruebas. Este PR también cambia solo documentos, así que la equivalencia se mantiene al mergearlo.
  - **La sesión de FR-013** se hizo en `juntia-dev`, con un build de producción, revisando los registros del servidor de la app. Las líneas propias de Vercel en producción se revisan en la repetición de los 7 días (decisión 31, segunda precisión del 1 de diciembre de 2026).
  - **Pendiente antes del uso con datos reales** (precondición de 005-T094; nada de esto está superado; salida en `specs/005-gate-mvp-1/evidence.md`, «Antes del uso con datos reales»):
    - la copia cifrada de producción (T079) y la **restauración real** (V14, T097). **Hechas el 15 de diciembre de 2026** (decisión 47, destino A): `COPIA LISTA`, `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`, con datos de prueba; la fila está en `specs/005-gate-mvp-1/evidence.md`, «Antes del uso con datos reales». Esa copia tenía 32 migraciones. **La V14 del esquema definitivo, con 33 migraciones, también está hecha** (15 de diciembre de 2026, 49.4: `COPIA LISTA`, `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`). *Constancia:* decía que la V14 del esquema definitivo estaba pendiente;
    - la cadencia semanal de copias (FR-062): **confirmada** (15 de diciembre de 2026, A1): los domingos, a cargo del fundador con gpg; cada copia en un disco externo y en Google Drive, y la frase de cifrado en Bitwarden. Literales: «las copias las hace [el fundador con gpg] los domingos» (con el nombre sustituido) y «disco externo y google drive, la frase ya está en bitwarden». Rige desde el primer dato real (32.4), con el recordatorio semanal de P10. *Constancia:* decía que el día fijo, el dueño y el recordatorio los elegían los fundadores;
    - V3, el humo de release, con la parte A de V10 (T081, T089): la parte en el navegador la hizo el gestor por decisión de los fundadores (15 de diciembre de 2026); **en los teléfonos (ADR-026 §5.2), PASS en los dos, confirmado por los fundadores el 29 de diciembre de 2026** (literal: «Todo pasó»); falta anotar las versiones de iOS y la fecha (*Constancia:* decía «pendiente», y lo que sigue sobre el teléfono 1 es la historia anterior); la parte A de V10 se cierra después de T092 y antes de T094 (51.8): el teléfono 1 todavía no pasa, por el área segura inferior y por el teclado en «Anotar gasto» (los corrige el #207, fusionado en `1cbee116`, y la prueba se repite sobre ese SHA). *16 de diciembre de 2026:* sobre `1cbee116`, el teléfono 1 todavía no pasa, por regresiones de movimiento en las hojas que trajo el #207; se corrigen en un PR aparte. El icono era una decisión de marca de los fundadores: el #207 trae el icono B, el que eligieron (literal en el #207: «La B»). *Constancia:* decía «los corrige el PR de la sesión `pwa-iphone-fix`», y que el icono quedaba como decisión de marca de los fundadores. Va con la exportación sin gasto ficticio por P3 y la 50.10;
    - «Mi cuenta → Privacidad» en producción (FR-067): el texto aprobado coincide (15 de diciembre de 2026, hecho por el gestor por decisión de los fundadores). El hallazgo menor de `partnerLater` está corregido en el #206 (merge `96dd1db0`, 16 de diciembre de 2026; textos aprobados por los fundadores), y su comprobación visual con la pareja activa va dentro de V3 en el teléfono. *Constancia:* decía «un hallazgo menor espera su decisión»;
    - V11, la recuperación de acceso (T090): **PASS de los dos fundadores, confirmado por ellos el 29 de diciembre de 2026** (literal: «Todo pasó»); **falta copiar el límite de correos de Auth**. *Constancia:* decía «pendiente»;
    - V12, la vuelta atrás entre dos despliegues compatibles con el mismo esquema, nunca a `2a99a3e` (T091): **hecha** (15 de diciembre de 2026, PASS, P2). *Constancia:* sin estado;
    - V16, los estados extremos (T104a), en el arnés local, sin Supabase, con la equivalencia por archivo (49, P1): **hecha** (15 de diciembre de 2026: 6 celdas en PASS y la celda 5 con un fallo no crítico). *Constancia:* decía «en `juntia-dev` (T104a); por la 49 (P1), se hace en el arnés local, sin Supabase»;
    - restaurar en `juntia-dev` las migraciones de Planes, que quedaron fuera tras el ensayo del borrado (V15), antes del despliegue de Planes y de V16. **Estado actual (2 de diciembre de 2026):** el gestor aplicó en `juntia-dev` `20261130120000_outings` y `20261130120100_outings_move_to_pair`, y quedó con 15 migraciones, las mismas que producción. **Desviación temporal:** se hizo después del merge del PR B (#130), no antes del despliegue de Planes. Antes de V16 se vuelve a comprobar la equivalencia del esquema con producción (`specs/005-gate-mvp-1/evidence.md`, «Antes del uso con datos reales»).
  - **Pendiente en el nivel B**, la validación por uso real (30.6, 31.3 y 32.1). **Condición de inicio:** que Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios estén aceptados y en producción (decisión 32, que enmienda la 30.6; ningún dato real antes). **Enmienda del 11 de diciembre de 2026 (34.28, que enmienda la 32.1):** basta con que el Presupuesto integral v1 (008) esté aceptado y en producción; los otros cuatro bloques se suman con la app en uso. Lo demás de esta condición no cambia: todas las filas de «Antes del uso con datos reales» y T092. Que las filas de «Antes del uso con datos reales» estén cerradas; y que el **escenario humano completo de §4 (T092)** esté hecho, porque T094 depende de él (30.6 y 30.7; no está superado). *Constancia:* hasta el 2 de diciembre de 2026, la condición era «Planes, Recurrentes y calendario y el Presupuesto integral v1» (30.6). Incluye:
    - la revalidación con datos reales de P1, K, P2 y E (32.3) y la de SC-006 de la 006 y SC-005 de la 007 (32.5), con su propio criterio de cierre, que no termina con los 7 días;
    - la secuencia de la 32.1: los siete bloques en producción, las verificaciones previas, T092 y T094 (*enmendada por la 34.28*: la 008 en producción en lugar de los siete bloques);
    - los 7 días de uso diario (T095) y las valoraciones (V13, T100);
    - al empezar el uso real (T095, F131-27): la exportación completa de V10 con datos reales (T089, parte B; la parte B de SC-008) y el **guardado de un gasto desde el iPhone** (V3, parte B; F131-25);
    - las salidas internas y aceptaciones humanas de P0-1, P0-2 y P0-3 (002-T103, 003-T073 y 004-T084);
    - V1 (F02, T004, T005 y T070), V4, V6, V7 y V8, incluida la versión de iOS de 004-T052;
    - la repetición de la revisión de registros de FR-013.
  - **Pendiente en el nivel C**, el gate de apertura al público (31.4), **solo si los fundadores deciden abrir Juntia**:
    - **F-1 temporal de la 008** (`[V]` 8, ADR-021 §5.4; 008-T017 a T020 y la parte de F-1 de T022; 34.27.1; T021 no, sigue bloqueando el PR A), con su evidencia y su instrumento conservados; no se declara superada. Con ella, la medición en frío de la 34.25 y la igualdad estructural exacta de la 34.26;
    - V2 (la matriz final de S1–S5), con los `[P]`, los criterios del handoff y las revisiones visuales 002-T101, 004-T041 y 004-T056;
    - V5 (VoiceOver y contraste);
    - V9 (CLS en iPhone con el Mac);
    - Android real;
    - el teclado físico y el foco a 1440;
    - los requisitos públicos: la eliminación de cuenta en la interfaz, los términos y la revisión legal, el correo propio, la apertura del registro y la enumeración por la API de Auth.
  - **Excepciones aprobadas vigentes** (`specs/005-gate-mvp-1/evidence.md`):
    - el CLS por fuentes tardías (26.1);
    - **la ampliación de la 26.1 a Planes y a Actividad** (3 de diciembre de 2026; fundadores: «Ampliar la 26.1 (Recomendado)» y «Sí, incluir Actividad (Recomendado)»; `specs/006-planes/evidence.md`):
      - Las rutas `/actividad/planes` y su detalle entran en el residuo de fuentes tardías, por el mismo mecanismo: Onest llega tarde con `font-display: swap`, y los textos alineados a la derecha se mueven de 3 a 11 px en horizontal.
      - En Chromium, con CPU y red lentas (run 47121554989), se desplazan 50 de 50 cargas. La lista tiene un CLS de 0,0000480 a 0,000358 y el detalle, de 0,000131 a 0,000157, muy por debajo del tope de 0,025.
      - No se midió en WebKit ni en Firefox.
      - Entra también Actividad: 1 de 50 cargas (oscuro, a 390), con un CLS de 0,000221 y el mismo mecanismo.
      - **Alcance numérico:** en las dos rutas de Planes y en Actividad, la excepción cubre un CLS ≤ 0,0004, la cifra de la opción que aprobaron los fundadores. Cubre solo el mecanismo de fuentes tardías. El tope de 0,025 de la 26.1 **no** se extiende a estas rutas: por encima de 0,0004, o con otro mecanismo, CLS = 0 vuelve a bloquear.
      - Con esto, T076 queda en rojo por excepción aprobada. Se revisa con D-01 después de MVP-1, igual que la 26.1;
    - la primera interacción con la pila de metas mientras la página termina de hidratarse (2 de diciembre de 2026, con su fila en la lista de MVP-2);
    - Android (005-T102).
  - **Planes (spec 006): aceptada con salvedades el 3 de diciembre de 2026.**
    - Los fundadores respondieron, literalmente: «Sí, aceptada con salvedades (Recomendado)».
    - Las salvedades:
      - SC-006 no fue a ciegas, y la prueba con datos reales queda en el nivel B (32.5);
      - SC-007 se cumple por excepción, con la ampliación de la 26.1;
      - las `[V]` (D) del comp 12 siguen en los niveles B y C.
    - La evidencia está en `specs/006-planes/evidence.md`.
  - **Recurrentes y calendario (spec 007): aceptada con salvedades el 9 de diciembre de 2026**, condicionada al GO de GPT sobre su PR de cierre (decisión 29.22).
    - Alejandro respondió, literalmente: «Aceptar ya con excepción».
    - Las salvedades: T117, T118, T119 y T120 quedan como pendientes expresos de la excepción, sin darse por superados; SC-003 pasa con la salvedad de T019.
    - *15 de diciembre de 2026:* T119 queda sustituida por la verificación con agentes (decisión 48), con sus salvedades; no se da por hecha por los fundadores. T117, T118 y T120 no cambian.
    - La evidencia está en `specs/007-recurrentes-calendario/evidence.md`.
  - **Créditos y deudas (spec 009): aceptada con salvedades el 12 de diciembre de 2026** (decisión 36), en producción desde ese día (`82deebe`; migraciones con la etiqueta `db-prod-2026-12-12`).
    - Alejandro respondió, literalmente: «cierra la 09».
    - Las salvedades: el contraste externo de la 28.15 (T036) se sustituye por un contraste sintético; T037 (SC-007, SC-008 y VoiceOver) queda pendiente; y al empezar a usarla, se compara el primer extracto real con la tabla de Juntia.
    - *15 de diciembre de 2026:* T037 queda sustituida por la verificación con agentes (decisión 48), con sus salvedades.
    - La evidencia está en `specs/009-creditos-deudas/evidence.md`.
  - **Cuentas, activos y patrimonio (spec 010): aceptada con salvedades el 12 de diciembre de 2026** (decisión 41), en producción desde ese día: el backend con el #186 (`f2f98f5`; migraciones con la etiqueta `db-prod-2026-12-12-patrimonio`) y la interfaz con el #187 (`802f8ef`). Salvedades: T035 (SC-006 a SC-008 y VoiceOver) y la revalidación de K con datos reales (32.3), pendientes. La evidencia está en `specs/010-cuentas-activos-patrimonio/evidence.md`.
    - *15 de diciembre de 2026:* T035 queda sustituida por la verificación con agentes (decisión 48), con sus salvedades.
    - *Constancia:* hasta este cierre, esta línea decía que la 010 estaba «en documentación activa» desde el 12 de diciembre de 2026 (PR #182), con el Clarify respondido ese día (decisión 37).
  - **Flujo y liquidez (spec 011): aceptada con salvedades el 13 de diciembre de 2026** (decisión 44), en producción desde ese día: el backend con el #191 (`cd08925`; migraciones con la etiqueta `db-prod-2026-12-13-flujo`) y la interfaz con el #193 (`8b730d2`). Salvedades: axe a 1440, la medición D-8 y la revalidación con datos reales (32.3), pendientes. La evidencia está en `specs/011-flujo-liquidez/evidence.md`.
    - *Constancia:* hasta este cierre, esta línea decía que la 011 estaba «en documentación activa» desde el 12 de diciembre de 2026 (PR #188), con el Clarify respondido ese día (decisión 40) y los comps aprobados (decisión 42, PR #190).
  - **Proyecciones y escenarios (spec 012): aceptada con salvedades el 15 de diciembre de 2026** (decisión 48), en producción: el backend con el #197 (`77bb4eb`; migraciones con la etiqueta `db-prod-2026-12-14-proyecciones`) y la interfaz con el #198 (`e94adc3`, desplegado en Vercel el 15 de diciembre de 2026). Salvedades: T035 queda sustituida por la verificación con agentes (48.1), con VoiceOver real en iPhone y los tiempos de los SC para el feedback del uso real (48.3); los defectos menores pendientes del #200 (48.5); axe a 1440; y la revalidación de E con datos reales (32.3). La evidencia está en `specs/012-proyecciones-escenarios/evidence.md`.
    - *Constancia:* hasta este cierre, esta línea decía que la 012 estaba «en documentación activa» desde el 13 de diciembre de 2026 (PR #192), con el Clarify respondido ese día (decisión 43) y ADR-025 aceptado.
  - **Estado al 15 de diciembre de 2026: los siete bloques de planificación (006 a 012) están construidos, aceptados con salvedades y en producción.** Con la 012 se cumple la parte de la 36.3 que pedía terminar los siete bloques antes de usar Juntia en el día a día. **La copia y la restauración real (T079 y T097) están hechas** (decisión 47). **Para habilitar el uso con datos reales sigue faltando**, sin darse por superado (32.1, enmendada por la 34.28, y 36.3):
    - las demás filas de «Antes del uso con datos reales» (`specs/005-gate-mvp-1/evidence.md`) que siguen `[PENDIENTE]`: V3 en los teléfonos (T081), V11 (T090), 007-T050 (P8) y P9; la parte A de V10 (T089) sigue en su fila, pero se cierra después de T092 y antes de T094 (51.8). *Constancia:* decía «la cadencia semanal de copias (FR-062), V3 con la parte A de V10 (T081, T089), «Mi cuenta → Privacidad» en producción (FR-067), V11 (T090), V12 (T091) y V16, los estados extremos en `juntia-dev` (T104a; su PR, el #177, sigue en borrador)». FR-067 (en el navegador), V12 y V16 están hechas, y el #177 queda sustituido por el PR documental del grupo A;
    - el escenario humano completo de §4 (T092);
    - y, después, la apertura del periodo con T094, que da inicio al nivel B (sus pendientes, en «Pendiente en el nivel B», arriba, no cambian).
    - **Para las copias con datos reales** (recomendación del gestor tras T097, no una decisión): cada copia se guarda en dos lugares distintos, y la frase de cifrado queda accesible para los dos fundadores. *15 de diciembre de 2026:* pasa a ser una decisión, con la cadencia de los domingos (49, A1).
    - **Plan de habilitación del uso real, aprobado el 15 de diciembre de 2026** (decisión 49, literal: «Sí, aprobamos»). El orden está en la 49.2. Estado de cada paso, sin dar por hecho nada que no lo esté:
      - **C1 (`update_credit`): hecho.** El #202 tuvo el GO definitivo de GPT sobre `1c732ad8` (run 49602154012) y se fusionó en `96544c78`. Su migración se aplicó en producción antes del merge: etiqueta `db-prod-2026-12-15-update-credit`, 33 migraciones verificadas (49.3). El egress del ciclo está pendiente de confirmar por los fundadores. *15 de diciembre de 2026:* antes de V14, Alejandro confirmó, literal: «Egress OK»;
      - **V14 del esquema definitivo: hecha** (15 de diciembre de 2026): 33 migraciones, `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA` (49.4). Alejandro confirmó «Egress OK» antes de la copia;
      - **PWA básica instalable** (decisión 50, literal: «Sí, ratificamos»; ADR-026, aceptado): **en `main` y en producción.** El #204 tuvo el GO técnico de GPT (run 49669286817) y se fusionó en `e2e268a4`, que es lo que sirve producción. F204-01 pasó en local. Lo de los teléfonos (ADR-026 §5.2) sigue pendiente, en V3;
      - **V12: hecha** (15 de diciembre de 2026, PASS; P2): rollback a `25cf57e` y promote de `e2e268a`, nunca `2a99a3e`;
      - **V16: hecha** (15 de diciembre de 2026; P1, variante b): en el arnés local, sobre `e2e268a4`, con 6 celdas en PASS y la celda 5 con un fallo no crítico, a la lista de MVP-2. T104a marcada. El #177 queda sustituido. *16 de diciembre de 2026:* **equivalencia con el SHA definitivo `1cbee116` acreditada.** Por archivo y con las dependencias compartidas, cambian 35 archivos de la clausura, entre ellos el marco común (`globals.css`, `app-shell.tsx`, `segmented.tsx`), así que se repitieron las siete celdas en el arnés: el mismo resultado, 6 en PASS y la celda 5 con el mismo D1 no crítico, sin fallos críticos. Como `1cbee116` pasó a ser provisional, la equivalencia se repite con el SHA definitivo, solo en las celdas que toque;
      - **V3 en el navegador y FR-067: hechas por el gestor por decisión de los fundadores** (literal: «si hazla»), no como verificación humana. La red, un solo dominio; «Sin conexión» y `deleteHowTo`, literales; 390 y 1440; la exportación JSON, válida pero vacía, así que no acredita el contenido ni la parte A de V10, que sigue pendiente;
      - **P9:** los fundadores respondieron, literal: «anulalos o dejalos ahi sabemos q son de prueba». Se anulan como primer paso de T092;
      - **A1: confirmada** (15 de diciembre de 2026): el fundador con gpg, los domingos; disco externo y Google Drive; la frase en Bitwarden. El acceso de los dos a la frase es el de A1 en el plan aprobado, no una confirmación de ahora;
      - **Auditoría de UX (decisión 51, literal: «si hazla así, solo lo que bloquea antes de T092»):** la pasada visual dio 0 BLOQUEA, 3 MOLESTA y 12 PULIDO. Antes de T092 se corrigen y se despliegan los hallazgos BLOQUEA y, por la 51.6 (16 de diciembre de 2026, literal «ya»), los MOLESTA VI1, VI2 y VI3, en un PR de código propio; lo demás, con la app en uso. *Constancia:* hasta la 51.6 decía «en curso. Antes de T092 se corrigen y se despliegan solo los hallazgos BLOQUEA; lo demás, con la app en uso»;
      - **La tarjeta del plan en Inicio (51.7):** se queda como está y se corrige después de T092, en un PR aparte; no bloquea T092;
      - **#208: fusionado** (merge `67a18ae5`, 16 de diciembre de 2026, 18:48 UTC; Vercel en «success» y producción en 200). VI1 a VI3 y los estados vacíos añadidos de la 51.6 están **corregidos y en producción**;
      - **#209: GO definitivo de GPT** sobre `a347abe2` (run 49877739970, gate en verde, `db-integration` 552/552), entonces pendiente del merge de los fundadores. Es un arreglo de la infraestructura de pruebas, sin cambios de producto: corrige los interbloqueos de `db-integration`, pasa `restore-cash-flow.test.ts` al proyecto `integration-locks` y agrega una guardia nueva. A raíz de él, GPT recomendó impedir las escrituras concurrentes de la app en una restauración real; quedó como precisión operativa en el quickstart de la 002, §4.3. *16 de diciembre de 2026:* **fusionado** (merge `1573a39a`);
      - **#207: fusionado** (merge `1cbee116`, 16 de diciembre de 2026, 22:29 UTC), con el **GO de GPT** sobre `c1b071cc` y el gate 49887756984 en verde. Corrige los dos hallazgos del teléfono 1 en V3 (el área segura inferior y el teclado sobre el monto en «Anotar gasto»), con la enmienda 1 de ADR-026, y trae el icono B, los segmentos iguales del `Segmented`, el saludo sin truncar y el reparto B1 en Nosotros. Despliegue de Vercel en **«success»** tras el merge y producción en 200 (lo comprobó el gestor el 16 de diciembre de 2026). *Constancia:* decía que, cuando el gestor revisó, el despliegue seguía en «pending», y que su estado final quedaba `[PENDIENTE]`;
      - **SHA candidato definitivo de la habilitación: `1cbee116`** (16 de diciembre de 2026). Contiene el #204, el #206, el #207, el #208 y el #209. Es el SHA de V3 en los teléfonos, de V11, de T092 y de la parte A de V10; V16 ya tiene su equivalencia con él. **Provisional desde el mismo 16 de diciembre de 2026:** V3 en el teléfono 1, sobre `1cbee116`, encontró regresiones de movimiento en las hojas, introducidas por el #207 (fila de V3 en `evidence.md`). Se corrigen en un PR aparte, en curso. El SHA definitivo será el del merge de ese PR, y con él se repite la equivalencia de V16 por archivo, solo en las celdas que toque. Lo hecho sobre `1cbee116` se conserva. *Constancia:* hasta esta precisión, `1cbee116` figuraba como definitivo, sin más;
      - **#210: fusionado** (merge `dd62fd79`, 17 de diciembre de 2026, 00:37 UTC). Corrige las regresiones de V3 en las hojas que trajo el #207: los saltos de alto y de teclado, el hueco al volver a Solo tú, el área segura en los marcos `bare` y los select nativos. **No pasó por GPT, por decisión de Alejandro** (literal: «no ahora no lo mandamos a GPT quiero q un agente independiente lo revise aca mismo»). Lo revisaron en la sesión del gestor dos agentes independientes, en dos rondas: la primera encontró 1 BLOQUEA, 2 MAYOR y 6 NIT, y la segunda, 1 regresión (M1) y NIT. Todo quedó corregido antes de marcarlo listo. Despliegue de Vercel de `dd62fd79` en **«success»** y producción en 200 (lo comprobó el gestor el 17 de diciembre de 2026). *Constancia:* decía «`[PENDIENTE]`: el despliegue de `dd62fd79` en Vercel»;
      - **PR 2, anatomía de hojas** (decisión de los fundadores del 16 de diciembre de 2026, literal: «voy con lo q me recomiendas»): pie fijo con la acción principal, «×» en todas las hojas y confirmación al descartar. Está por venir. Por eso **`dd62fd79` también es provisional**: el SHA definitivo de la habilitación será el del merge del PR 2, y sobre ese SHA se hacen V3 en los teléfonos y la equivalencia de V16 (desde `1cbee116`, solo en las celdas que toque). *Constancia:* hasta esta precisión, el definitivo iba a ser el merge del PR de las regresiones (el #210);
      - **#211: fusionado** (merge `3aa0f5ed`, 17 de diciembre de 2026, 03:36 UTC). Es el PR 2 de anatomía de hojas y aplica la **decisión 52** (52.1 a 52.4, registrada en §15.10 por el propio #211). HEAD candidato `64a881bc`, con el gate completo en verde (run 49965914436: `a11y-session`, `app`, `db-integration`, `db-sql`, `e2e` y `restore-drill`). Antes había fallado el run 49955130665, en `a11y-session`, porque las pruebas no se habían adaptado a la 52.3; no era un defecto del producto. **Sin GPT, por decisión de Alejandro:** lo revisaron dos agentes independientes. La corrección K («Reintentar» de 44 px) va aparte y se declaró como corrección de accesibilidad. Que «Cancelar» cierre sin preguntar queda como límite pendiente de gate (decisión 52). Despliegue de Vercel de `3aa0f5ed` en **«success»** y producción en 200 (lo comprobó el gestor el 17 de diciembre de 2026). *Constancia:* decía «`[PENDIENTE]`: el despliegue de `3aa0f5ed` en Vercel y producción en 200»;
      - **SHA candidato definitivo de la habilitación: `3aa0f5ed`** (17 de diciembre de 2026). `1cbee116` y `dd62fd79` quedan como provisionales, con lo que se hizo sobre ellos. Sobre `3aa0f5ed` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10. **V16: equivalencia acreditada** (17 de diciembre de 2026): de `1cbee116` a `3aa0f5ed` cambian 15 archivos de la clausura, todos de hojas y diálogos; el marco común no cambia. La única celda afectada es la 5, con sus hojas abiertas, y se repitió en el arnés con el mismo resultado: FAIL no crítico por D1, con las cifras enteras y axe en 0. Las otras seis siguen en PASS. *17 de diciembre de 2026:* **pasa a provisional**, porque el SHA definitivo es ahora `5ccaded4` (#212). Lo hecho sobre `3aa0f5ed` se conserva;
      - **Lista de V3 en los teléfonos, sobre `3aa0f5ed`**, la que el gestor pasa a los fundadores (cada fundador en su teléfono). Combina tres listas: los pasos de ADR-026 §5.2 y los 16 puntos del #207; los 14 puntos de «Para comprobar en el iPhone» del #210; y la lista del #211, en `docs/audits/2026-12-v3-anatomia/README.md` (con J como [V]). Lo de «Sin guardar datos de prueba» sigue igual. *Constancia:* la lista de abajo era la del 16 de diciembre, sobre `1cbee116`, solo con el #207.
      - **#212: fusionado** (merge `5ccaded4`, 17 de diciembre de 2026, 14:32 UTC; HEAD candidato `736079f3`). Gate completo en verde, run 50070193933. El job `db-sql` falló una vez porque Supabase no arrancó: fue un fallo de infraestructura y no corrió ninguna prueba SQL. Alejandro autorizó relanzar solo ese job (literal: «sí, relánzala») y pasó. **Contiene:**
        - el rebote elástico lateral de las hojas en iOS, que vio el fundador en V3 y es anterior al #211;
        - «Crear plan» en Planes vacío, que pasa a ser el primario del sistema;
        - la causa raíz del parpadeo A→B→A→B de todos los `Segmented`, que venía del #207: `MotionValue.set` dejaba una velocidad heredada, y se corrige con `jump()`;
        - los tamaños que decidió Alejandro el 17 de diciembre de 2026, a pregunta del gestor: la acción principal de los estados vacíos en md (44 px), y todos los pies de hoja en lg (52 px), también las confirmaciones (literal de la confirmación: «Sí, 52 px en todos»). Están en `docs/design/COMPONENT_SPECIFICATIONS.md`.
        **Sin GPT, por decisión de Alejandro:** lo revisaron dos agentes independientes, en dos rondas. Despliegue de Vercel de `5ccaded4` en **«success»** y producción en 200 tras el merge (lo comprobó el gestor el 17 de diciembre de 2026, por la API de estados del commit). *Constancia:* decía «`[PENDIENTE]`: el despliegue de `5ccaded4` en Vercel y producción en 200»;
      - **SHA candidato definitivo de la habilitación: `5ccaded4`** (17 de diciembre de 2026). `3aa0f5ed` pasa a provisional, como antes `1cbee116` y `dd62fd79`. Sobre `5ccaded4` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10. **V16: equivalencia acreditada** (17 de diciembre de 2026). De `3aa0f5ed` a `5ccaded4` cambian 3 archivos de la clausura:
        - `bottom-sheet.tsx`: el eje x cerrado en el cuerpo de la hoja y el pie alineado al centro desde `sm`;
        - `segmented.tsx`: `jump()` en lugar de `set()`, solo al animar un cambio de valor;
        - `goals-screen.tsx`: el botón del estado vacío de Metas, que ninguna celda muestra.
        La celda afectada es la 5, con sus hojas abiertas. Repetida, da el mismo resultado: FAIL no crítico por D1, con las cifras enteras y axe en 0. Las otras seis siguen en PASS. *17 de diciembre de 2026, más tarde:* **`5ccaded4` pasa a provisional** por el BLOQUEA del pase de Impeccable (abajo). El SHA definitivo será el del merge del PR que lo corrige. La equivalencia de V16 sobre `5ccaded4` queda hecha: con el SHA nuevo solo se repetirán las celdas que toque ese PR;
      - **Lista de V3 sobre `5ccaded4`:** la de arriba (el #207, el #210 y el #211) más el #212: los selectores sin parpadeo al ir y volver entre Yo y Nosotros (y en los demás `Segmented`), sin rebote lateral al arrastrar de lado una hoja, y los tamaños nuevos (la acción de los estados vacíos de 44 px, y los pies de hoja y las confirmaciones de 52 px). Sigue sin guardarse ningún dato de prueba;
      - **Pase de Impeccable sobre `5ccaded4`: hecho** (17 de diciembre de 2026), solo de verificación: **1 BLOQUEA, 4 MOLESTA y 3 PULIDO**. El BLOQUEA: al abrir o cerrar el teclado, la hoja sale por arriba de la pantalla en 20 de 28 hojas. **Se corrige en un PR nuevo antes de T092**, y su merge será el SHA definitivo. *Constancia:* decía «en curso, solo de verificación. Si encuentra algo que bloquea, habrá otro PR y otro SHA». **Cerrado** con el #213 (abajo): su único BLOQUEA está corregido, y P1 y P2 quedan anotados para después;
      - **#213: fusionado** (merge `e8d7a56f`, 17 de diciembre de 2026, 17:49 UTC). Contiene:
        - **B1 de Impeccable**, la hoja que salía por arriba con el teclado. La causa raíz: en iOS el teclado sube en varios eventos de viewport, el alto iba por otro camino que el borde inferior y se ignoraba el nuevo máximo. El arreglo engancha el alto al spring del borde, con el desplazamiento del viewport en el mismo cuadro;
        - **M1:** se elimina el doble desplazamiento al enfocar un campo;
        - **M2**, decisión de Alejandro del 17 de diciembre de 2026. Con el teclado abierto, el pie vuelve al flujo si quedan menos de 120 px sobre él, y regresa a fijo a partir de 136. El gestor preguntó «¿Hago que el pie baje con el contenido cuando el teclado deja poco espacio?», y Alejandro respondió, literal: «me voy con tus recoemdnaciones pero q se pruebe bien». Quedó en `docs/design/COMPONENT_SPECIFICATIONS.md` §BottomSheet;
        - **M3:** queda como [V] en Safari;
        - **M4:** el contraste de «Guardar como atajo» pasa a ≥ 4,5:1, con `--comp-preset-copy-bg`;
        - **P3:** el hover del primario en oscuro sube a 4,56:1;
        - un arreglo anterior: la retención de Anotar ya no se reinicia cuando iOS desplaza el viewport.
        **Sin GPT, por decisión de Alejandro:** lo revisó un agente independiente en dos rondas. En la segunda dio «listo», y se atendieron los NIT. El gate completo quedó en verde. Despliegue de Vercel de `e8d7a56f` en **«success»** y producción en 200 tras el merge (lo comprobó el gestor el 17 de diciembre de 2026, por la API de estados del commit). *Constancia:* decía «`[PENDIENTE]`: el despliegue de `e8d7a56f` en Vercel ___ (producción responde 200)»;
      - **SHA candidato definitivo de la habilitación: `e8d7a56f`** (17 de diciembre de 2026). `5ccaded4` queda como provisional, igual que `3aa0f5ed`, `dd62fd79` y `1cbee116`. Sobre `e8d7a56f` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10.
        **V16: equivalencia acreditada** (17 de diciembre de 2026). De `5ccaded4` a `e8d7a56f` cambian 4 archivos de la clausura: `bottom-sheet.tsx`, `keyboard-geometry.ts`, `segmented.tsx` y `annotate-sheet.tsx`. Cambia además `tokens.css`, que `globals.css` importa: el hover del primario en oscuro y un token nuevo para «Guardar como atajo». La celda afectada es la 5, por sus hojas. Repetida, da el mismo resultado, FAIL no crítico por D1, y las 44 capturas son idénticas byte a byte a las de `5ccaded4`. Las otras seis siguen en PASS. *17 de diciembre de 2026, más tarde:* **pasa a provisional**, porque el SHA definitivo es ahora `b192acd5` (#214). Lo hecho sobre `e8d7a56f` se conserva;
      - **Lista de V3 sobre `e8d7a56f`:** la del #207, el #210, el #211 y el #212, más la del iPhone de `docs/audits/2026-12-v3-teclado/README.md` (con M3 como [V]). Sigue sin guardarse ningún dato de prueba;
      - **V3 · teléfono 1 sobre `e8d7a56f` (17 de diciembre de 2026):** Alejandro, en su iPhone (PWA, oscuro, unos 390 px), reportó tres cosas:
        1. en Inicio en Nosotros sin datos, «Metas» se veía fuera de lugar bajo el vacío de gastos;
        2. en «Registrar un crédito», el botón quedaba fijo sobre la barra inferior, tapaba un campo y dejaba un hueco al final;
        3. en el calendario de Recurrentes, la fila del mes iba pegada al segmentado.
        Las tres las corrige el #214 (`docs/audits/2026-12-v3-layout/README.md`). *Constancia:* sobre `e8d7a56f`, el teléfono 1 todavía no pasaba;
      - **#214: fusionado** (merge `b192acd5`, 17 de diciembre de 2026, 19:48 UTC). Contiene:
        - **«Registrar un crédito» como página:** el #211 había metido `SheetDock` en `CreditForm`, que comparten la hoja y la página. En la página, el botón quedaba fijo sobre la barra inferior, tapaba un campo y dejaba un hueco de unos 100 px al final. Ahora las acciones van en el flujo; la hoja no cambia. Era el único formulario de página afectado;
        - **el calendario de Recurrentes:** el relleno superior que faltaba entre el segmentado y la fila del mes;
        - **Metas en una fila compacta en el Inicio vacío**, por la **decisión 53** (§15.10; literal: «Fila compacta (Recomendado)»).
        **Sin GPT:** lo revisó un agente independiente, que dio «listo», y se atendieron los NIT. El gate completo quedó en verde. Despliegue de Vercel de `b192acd5` en **«success»** y producción en 200 tras el merge (lo comprobó el gestor el 17 de diciembre de 2026, por la API de estados del commit). *Constancia:* decía «`[PENDIENTE]`: el despliegue de `b192acd5` en Vercel ___ (producción responde 200)»;
      - **SHA candidato definitivo de la habilitación: `b192acd5`** (17 de diciembre de 2026). `e8d7a56f` queda como provisional, igual que `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`. Sobre `b192acd5` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10.
        **V16: equivalencia acreditada** (17 de diciembre de 2026). De `e8d7a56f` a `b192acd5` cambian 5 archivos de la clausura, y ningún CSS:
        - `bottom-sheet.tsx`: la opción `inFlow` de `SheetDock`, que por defecto vale `false`;
        - `text-link.ts`, que es nuevo;
        - `goals-home.tsx`, `couple-home-view.tsx` y `home-view.tsx`: la fila compacta, solo con el mes vacío y sin metas.
        Ninguna celda está afectada: las celdas 1 y 6 tienen datos, y ninguna monta el Inicio en Yo. Se capturaron igual las 44, y son idénticas byte a byte a las de `e8d7a56f`. El resultado sigue igual: seis celdas en PASS y la 5 con el D1 no crítico. *21 de diciembre de 2026:* **pasa a provisional**, porque el SHA definitivo es ahora `ac642ee3` (#215). Lo hecho sobre `b192acd5` se conserva;
      - **Lista de V3 sobre `b192acd5`:** la del #207, el #210, el #211, el #212 y el #213, más los puntos de «Para comprobar en el iPhone» de `docs/audits/2026-12-v3-layout/README.md`. Sigue sin guardarse ningún dato de prueba;
      - **#215: fusionado** (merge `ac642ee3`, 21 de diciembre de 2026, 19:01 UTC). Es el arranque de la PWA en iOS, con la enmienda 2 de ADR-026 (§10). Contiene:
        - **el problema:** al abrir la PWA en frío, la pantalla se veía negra unos 3 s (Alejandro, 20 de diciembre). Se hace antes de T092 por la **decisión 54** (literal: «y porq no de una vez?»);
        - **12 pantallas de arranque de iOS** en lino con el isotipo, de 375×667 a 440×956, solo en vertical y solo para iPhone. La meta `apple-mobile-web-app-capable` va por `metadata.other`. Límite conocido: en horizontal y en iPad el arranque sigue en negro;
        - **`navigationPreload` en el service worker**, por la **decisión 55** (literal: «Precarga en el SW (Recomendado)»). R3 cambia: las rutas excluidas también pasan la precarga. Para revertir, `navigationPreload.disable()`;
        - **el diagnóstico del arranque con sesión:** no hay un arreglo seguro en el servidor que no toque la autenticación. Se comprobó en el JWKS de producción, en solo lectura: 1 clave EC ES256. Las opciones (b) y (c) quedan descartadas o para después;
        - **pruebas:** R7 nunca se había cumplido en los 42 `browser.newContext()` hechos a mano. Ahora llevan `serviceWorkers: "block"`, con una prueba que lo vigila.
        **Revisión:** un agente independiente dio «listo», con 1 MAYOR (la meta de Apple) ya atendido. **Gate:** tres intentos en rojo. El primero, por un caso a11y que esperaba ERR_INTERNET_DISCONNECTED. El segundo, porque Supabase no arrancó; Alejandro autorizó relanzar el job (literal: «sí, relánzalo»). El tercero, por ERR_ABORTED de `page.route` con el SW activo. El último, el run 50708263472, quedó en verde. Despliegue de Vercel de `ac642ee3` en **«success»** (lo comprobó el gestor el 21 de diciembre de 2026, por la API de estados del commit); en producción, `/pwa/splash/splash-1179x2556.png` responde 200 con `image/png`, sin pasar por el proxy. *Constancia:* decía «`[PENDIENTE]`: el despliegue de `ac642ee3` en Vercel»;
      - **SHA candidato definitivo de la habilitación: `ac642ee3`** (21 de diciembre de 2026). `b192acd5` queda como provisional, igual que `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`. Sobre `ac642ee3` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10.
        **V16: equivalencia acreditada** (21 de diciembre de 2026). De `b192acd5` a `ac642ee3` cambian 2 archivos de la clausura, y ningún CSS:
        - `src/app/layout.tsx`: los metadatos del `<head>`, que no se pintan;
        - `src/lib/brand/splash.ts`, que es nuevo.
        Se revisó aparte `public/sw.js` (la precarga), que no cambia lo que se pinta, y las 12 imágenes de `public/pwa/splash/`. Ninguna celda está afectada. En las capturas, 36 de 44 son idénticas byte a byte a las de `b192acd5`; en las 8 de las hojas solo cambia la fecha que trae por defecto el campo «Fecha». El resultado sigue igual: seis celdas en PASS y la 5 con el D1 no crítico. *22 de diciembre de 2026:* **pasa a histórico**, porque el SHA definitivo es ahora `dca630a2` (#216). Lo hecho sobre `ac642ee3` se conserva;
      - **Lista de V3 sobre `ac642ee3`:** la de arriba, más «Para comprobar en el iPhone» de `docs/audits/2026-12-pwa-arranque/README.md`. **El primer paso es borrar la PWA de la pantalla de inicio y volver a añadirla**, porque iOS guarda la pantalla de arranque al instalar. Sigue sin guardarse ningún dato de prueba;
      - **Lista de V3 en los teléfonos** (la que el gestor pasa a los fundadores, sobre `1cbee116`; cada fundador en su teléfono). Son los pasos de ADR-026 §5.2 (instalar desde Safari, o Chrome en Android, y ver el icono y el nombre; abrir desde el icono sin la barra de Safari; la barra de estado y las áreas seguras; si la sesión se copia al instalar; modo avión → «Sin conexión», y con red → «Reintentar»; salir) y los 16 puntos de «Comprobación en el iPhone» del cuerpo del #207. **Sin guardar datos de prueba en producción:** ningún punto guarda un movimiento. Los que escriben un monto terminan en «Descartar», y en el punto 16 (reparto 55/45) se revisan el formulario, los repartos y el resumen sin guardar, y después se descarta el borrador (precisión de GPT del 16 de diciembre de 2026). La persistencia entre dispositivos (P3) se mira con lo que ya exista, sin crear datos para eso. Las capturas de los fundadores no van al repositorio;
      - **Orden definitivo** (16 de diciembre de 2026): el #208, después el #207, después los teléfonos y V11, después el merge del PR documental del grupo A (con el SHA definitivo y V16), después T092 y por último T094. El #208 y el #207 ya están fusionados; el SHA definitivo y la equivalencia de V16 ya están en el PR documental (el #205);
      - **#216: fusionado** (merge `dca630a2`, 22 de diciembre de 2026, 04:30 UTC; 21 de diciembre, 23:30 en Colombia). Es la categoría de gasto «Domicilios» (**decisión 56**, §15.10):
        - **qué cambia:** Domicilios va después de Restaurantes, con la moto en lavanda. La rejilla de Anotar pasa a 12 categorías, y «Otra» vuelve a ocupar una sola casilla. El ícono se lee con `categoryLook`, que pinta como «Otra» una clave desconocida;
        - **revisión:** un agente independiente revisó `6a1919f1` y dio «listo por código», sin BLOQUEA ni MAYOR. Sus NIT se corrigieron en `192e57ec`; ese diff lo revisó el gestor, no el agente. **Gate** completo en verde sobre `192e57ec` (run 50961608654). El árbol de `dca630a2` es idéntico al de `192e57ec`;
        - **migración:** `20261221120000_category_delivery.sql`, aplicada en producción por el gestor antes del merge, después del preflight de solo lectura y del dry-run. Pregunta del gestor: «¿Aplico esta migración en producción?». Respuesta literal de Alejandro: «SI». Después: 34 migraciones locales y 34 remotas, y 13 categorías en orden 1 a 13, sin empates. Etiqueta `db-prod-2026-12-21-domicilios`, sobre `192e57ec`;
        - **producción:** el gestor comprobó Vercel en «success» sobre `dca630a2`, que responde 200 y que el CSS servido trae los tokens de Domicilios. **No se comprobó** con sesión iniciada ni en un teléfono: Anotar se revisa en V3.
        *Constancia:* decía «`[PENDIENTE]`: la categoría «Domicilios» […] Hasta entonces, `ac642ee3` sigue siendo el SHA vigente»;
      - **SHA candidato de la habilitación: `dca630a2`** (`dca630a214263203e0154abf50d9c97fce48cd77`, 22 de diciembre de 2026). *El mismo día, más tarde:* **pasa a provisional**, por el hallazgo del teclado (decisión 57); el definitivo será el merge de ese arreglo. *23 de diciembre de 2026:* **pasa a histórico**, con el #217 (`f35cbff2`). *Constancia:* decía «SHA candidato definitivo». `ac642ee3` queda como histórico, igual que `b192acd5`, `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`. Sobre `dca630a2` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10.
        **V16: equivalencia acreditada, con tres celdas repetidas** (21 de diciembre de 2026). De `ac642ee3` a `dca630a2` cambian 10 archivos de la clausura, más `tokens.css`. **Están afectadas la 3 (Plan), que puede tener una fila más, y la 1 y la 6 (Inicio), que pueden mostrar la ficha de Domicilios.** Las tres se repitieron con Domicilios en los datos y **siguen en PASS**. La 2, la 4 y la 5 no están afectadas, y la 7 tampoco. La 5 conserva el D1 no crítico. La rejilla de Anotar no es una celda de V16: la cubren `tests/e2e/annotate.e2e.ts` y V3. Detalle en `evidence.md`;
      - **Lista de V3 sobre `dca630a2`:** la de arriba, más «Lista para el iPhone» de `docs/audits/2026-12-domicilios/README.md`. **Antes de empezar, los dos cierran la app y la vuelven a abrir**, para que cargue la versión nueva. En Anotar, Domicilios va después de Restaurantes. Para ver la pantalla de arranque nueva hay que borrar la PWA y volver a añadirla. En producción se mira **sin guardar**; que un gasto en Domicilios salga bien en Inicio, Actividad y Análisis se comprueba con el primer gasto real;
      - **V3 sobre `dca630a2` (22 de diciembre de 2026): un hallazgo.** Literal: «lo q vemos raro sigue siendo cuando se abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan». No dijeron en qué hojas ni en qué teléfono; el gestor pidió un video. **Se corrige antes de T092** (**decisión 57**, §15.10; literal: «Arréglalo antes»). **V3 sigue `[PENDIENTE]`:** no han dicho nada del arranque, de «Solo tú»/«Nosotros», de los botones de abajo ni de Domicilios, así que nada de eso cuenta como revisado;
      - **#217: fusionado** (merge `f35cbff2`, 23 de diciembre de 2026, 02:39 UTC; 22 de diciembre, 21:39 en Colombia). Es el arreglo de los saltos del teclado en iOS (**decisión 57**, §15.10). **No trae migración:** siguen siendo 34, y la decisión 58 no se afecta:
        - **qué cambia, solo en iOS y solo como hoja:** la página ya no se desplaza al enfocar un campo; la hoja se anticipa al teclado con el último alto medido en ese teléfono; todo sube en un solo movimiento de 200 ms, y el pie baja y sube con la hoja. Android, el escritorio y el diálogo conservan su movimiento. Agrega una hoja de prueba en `/interno/primitivos`, que no existe en producción. Detalle en `docs/audits/2026-12-teclado-sin-saltos/README.md`;
        - **revisión independiente, dos rondas:** la primera, sobre `fcc9a310`, dio 3 MAYOR, corregidos en `adc649d5`. La segunda, sobre `d40ed23e`, dio 1 BLOQUEA y 1 MAYOR, corregidos en `7456bad1` y verificados por el revisor, que dio el PR por listo a falta de la prueba en el iPhone. Su último NIT se corrigió en `37fc5ea5`; ese diff lo revisó el gestor, no el revisor;
        - **gate** completo en verde sobre `37fc5ea5` (run 51175835389). El árbol de `f35cbff2` es idéntico al de `37fc5ea5`. **Vercel** en «success» sobre `f35cbff2`, comprobado por la API de estados del commit;
        - **prueba de Alejandro (22 de diciembre de 2026):** en Safari de un iPhone 17 Pro Max, con la hoja de prueba en la vista previa. Sobre `37fc5ea5`, los pasos de la prueba: «todo bien». Los demás literales están en la decisión 57. **No reemplaza a V3**, que se hace en la app real;
        *Constancia:* decía «`[PENDIENTE]`: el arreglo del teclado […] Con su merge, el SHA definitivo, se evalúa otra vez V16»;
      - **SHA candidato definitivo de la habilitación: `f35cbff2`** (`f35cbff28cdbe820395abe52dfcbf75872b6932e`, 23 de diciembre de 2026). `dca630a2` queda como histórico, igual que `ac642ee3`, `b192acd5`, `e8d7a56f`, `5ccaded4`, `3aa0f5ed`, `dd62fd79` y `1cbee116`. Sobre `f35cbff2` se hacen V3 en los teléfonos, V11, T092 y la parte A de V10.
        **V16: equivalencia acreditada** (22 de diciembre de 2026). De `dca630a2` a `f35cbff2` cambian 4 archivos de la clausura, y ningún CSS. **Solo la celda 5 usa lo que cambia**, la hoja. Se repitió dos veces, con el agente de usuario de escritorio y con el de un iPhone, y da el mismo resultado: el D1 no crítico y nada nuevo. Las otras seis siguen en PASS. **V16 no prueba el teclado:** mira la hoja quieta, en Chromium. Eso lo prueba V3. Detalle en `evidence.md`;
      - **Lista de V3 sobre `f35cbff2`:** la de arriba, más «Después del merge, en la app» de `docs/audits/2026-12-teclado-sin-saltos/README.md`. **Antes de empezar, los dos cierran la app y la vuelven a abrir.** Falta todo esto, en la app real, con la app instalada y en los dos teléfonos: Anotar y Nueva meta con el teclado, el arranque, «Solo tú»/«Nosotros», los botones de abajo y Domicilios. También falta anotar la versión de iOS. Todo **sin guardar**;
      - **copia y restauración con 34 migraciones: no se repiten antes de T092** (**decisión 58**, §15.10; literal: «Aceptamos no repetirla»). Es una excepción a la 49.4, solo para la migración de Domicilios. Razones técnicas del gestor: el `restore-drill` del gate del #216 pasó con la migración nueva, y `backup-manifest.sh` compara contra las migraciones de la etiqueta `db-prod-*`, sin un número fijo. *Constancia:* decía «Es un criterio del gestor, no una decisión de los fundadores». La copia y la restauración del 15 de diciembre no contienen la migración 34, y no se les atribuye;
      - **Después de `f35cbff2` (29 de diciembre de 2026):** se fusionaron el #218 (investigación, solo documentos; `6bcd1b07`), el #219 (Vite 8.3.7, solo dependencias de desarrollo; `4e5f028b`) y el #221 (una prueba de accesibilidad; `b8cdd1e7`). `src`, `public`, `supabase` y la configuración de Next no cambian, así que V3, V11 y V16 no se repiten. **El SHA de T092 y de la parte A de V10 pasa a ser `b8cdd1e7`**, o un merge posterior que tampoco cambie la app. `f35cbff2` sigue siendo el último que la cambió;
      - **V3 y V11: PASS confirmado por los fundadores** (29 de diciembre de 2026). De ellas solo faltan datos: las versiones de iOS, las fechas y el límite de correos de Auth (T090);
      - **pendientes** (*Constancia:* la lista empezaba con «V3 en los teléfonos sobre `f35cbff2`»; antes, decía «el arreglo del teclado (decisión 57), su merge como SHA definitivo y la evaluación de V16 con él; V3 en los teléfonos sobre ese SHA»; antes, «V3 en los teléfonos sobre `dca630a2`»; antes, «V3 en los teléfonos sobre `ac642ee3`»; antes, «V3 en los teléfonos sobre `b192acd5`»; antes, «V3 en los teléfonos sobre `e8d7a56f`»; antes, «el despliegue de `5ccaded4` en Vercel; el PR que corrige el BLOQUEA de Impeccable (la hoja sale por arriba con el teclado) y su merge como SHA definitivo; la equivalencia de V16 con ese SHA, solo en las celdas que toque; V3 en los teléfonos sobre ese SHA»; antes, «el despliegue de `5ccaded4` en Vercel; el pase de Impeccable (en curso); V3 en los teléfonos sobre `5ccaded4`»; antes, «V3 en los teléfonos sobre `3aa0f5ed`»; antes, «el PR 2 de anatomía de hojas y su merge como SHA definitivo; V3 en los teléfonos y la equivalencia de V16 sobre ese SHA», y antes, «el PR de las regresiones de movimiento de V3 (en curso), su merge como SHA definitivo y la equivalencia de V16 con él»); los datos que faltan de V3 y V11, 007-T050 (P8), la ejecución de P9 (antes del primer registro real), los hallazgos BLOQUEA de la auditoría de UX, corregidos y en producción (51.2; VI1 a VI3 de la 51.6 ya lo están, con el #208), el merge del PR documental del grupo A con la guía de configuración inicial (`specs/005-gate-mvp-1/guia-configuracion-inicial.md`), T092, la parte A de V10 (después de T092 y antes de T094; 51.8) y T094. *Constancia:* hasta la 51.8, la parte A de V10 iba con V3 en los teléfonos, antes de T092;
      - *Constancia:* hasta el PR documental del grupo A, esta lista decía que V14 del esquema definitivo estaba pendiente; que la PWA estaba en su PR de código, en borrador, sin gate completo ni GO, y no estaba en `main` ni en producción; y que V12, V16, V3 básica con la parte A de V10, FR-067, V11, T050, A1, P9, ese PR, T092 y T094 estaban pendientes.
  - **Lo siguiente es el Presupuesto integral v1** (Alejandro, 9 de diciembre de 2026, literal: «Presupuesto integral v1»).
  - **Presupuesto integral v1 (spec 008), «Distribución mensual»: aceptada con salvedades el 12 de diciembre de 2026** (decisión 38). Está en producción desde el 11 de diciembre de 2026.
    - Alejandro respondió en nombre de los fundadores, literalmente: «Aceptada con salvedades».
    - PR A, #175: merge `67f5655`, con `gate-completo` en verde sobre `1fd7cda`. Migraciones con la etiqueta `db-prod-2026-12-11` (008-T044).
    - PR B, #176: merge `4c1aab9`, con `gate-completo` en verde sobre `efd4f13`, desplegado en Vercel ese día.
    - El GO de GPT de #175 y #176 no está transcrito en el repositorio (38.2).
    - **Las salvedades** (38.1), sin darse por superadas:
      - SC-001 y SC-007 (T071) y VoiceOver (T072), sustituidas el 15 de diciembre de 2026 por la verificación con agentes (decisión 48), con sus salvedades;
      - SC-008 parcial, sin una cifra de CLS registrada (T065);
      - la alerta p95 sin conectar a la distribución;
      - el INP en alerta (T062);
      - F-1, es decir T017 a T020 y T022, en el nivel C (34.27.1).
    - La evidencia está en `specs/008-presupuesto-integral/evidence.md`.
    - **Uso con datos reales (34.28):** con la 008 aceptada y en producción, se cumple la condición de los bloques. El uso sigue esperando a todas las filas de «Antes del uso con datos reales» y a T092. **Además**, por la **36.3**, los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día: ni T094 ni el nivel B empiezan antes.
    - *Constancia:* hasta este cierre, esta línea decía que la 008 estaba «en documentación activa» (28.18; N-8) desde el 9 de diciembre de 2026, con su spec fusionada en `7494416` (PR #170). Alcance y Clarify decididos por los fundadores ese mismo día (decisión 34); ADR-021 aceptado el 10 de diciembre de 2026 (34.11). Comps y nombre visible, «Distribución mensual», aprobados el 10 de diciembre de 2026 (34.24): está todo lo previo al Plan, y lo siguiente es su gate. **11 de diciembre de 2026:** F-1 temporal de su PR A pasa al nivel C (34.27), y su aceptación y su paso a producción abren el uso con datos reales, con todas las filas de «Antes del uso con datos reales» y T092 (34.28).

### 15.2 Iconografía (cierra DEC-V03)

Biblioteca primaria elegida: **Phosphor Icons** (`@phosphor-icons/react`, MIT), con wrapper tipado `AppIcon` e imports individuales. Tabler, Lucide e Iconoir quedan descartadas. El mapa semántico `concepto → icono`, los pesos (Regular, Fill, Bold, Duotone) y los tamaños están en `docs/design/DESIGN_SYSTEM.md` §3. El inventario mínimo de §6.1.1 sigue siendo obligatorio.

### 15.3 Navegación (sustituye a §6.1.1)

- **Móvil:** Inicio · Actividad · **+ integrado** (al centro, a ras de la barra, no elevado) · Metas · Plan.
- **Cuenta:** avatar (`AccountButton`) en el encabezado de Inicio, Actividad, Metas y Plan; perfil al pie de la sidebar en escritorio. Un toque, **sin sexta pestaña y sin menú**. Rutas `/cuenta`, `/cuenta/perfil`, `/cuenta/pareja`, `/cuenta/apariencia`, `/cuenta/privacidad`, `/cuenta/seguridad`.
- Queda sin efecto la agrupación anterior «Inicio, Movimientos, Metas, Plan, Nosotros, Perfil».
- **Escritorio:** rail de 76 px desde 1024 y sidebar de 248 px desde 1280.
- **Destinos de escritorio** (decisión del 3 de noviembre, §15.10): Inicio · Actividad · Metas · Plan · **Balance**, más Anotar. Balance es destino **solo en escritorio**, en el rail y en el sidebar; en móvil la barra no cambia y el balance completo se abre desde Inicio. Desde 1024 el Shared Balance sigue siendo además un módulo de Inicio.
- **Selector Yo/Nosotros:** dentro del sidebar desde 1280; **a 1024, arriba a la derecha del contenido**, igual que en móvil y tablet. No hay popover desde el rail.
- **Tema:** solo en Mi cuenta › Apariencia. El sidebar no lleva control de tema.

### 15.4 DEC-G04 — fórmula aprobada

`total_destinado_neto = gasto_consumo + aporte_a_metas − retiro_de_metas − gasto_financiado_con_meta`

Es una **métrica de planificación**, no de consumo ni de liquidez. Se conserva en el dominio como función pura con tests. **Nunca** se rotula «Total gastado», nunca es el número héroe y puede ser negativa (se explica el signo). En la interfaz aparece solo como nota secundaria explicada, dentro de Análisis. La tabla de verificación con el caso de octubre y los casos de retiro y gasto con meta está en `docs/design/HANDOFF_CLAUDE_CODE.md`; los cálculos deben reproducirla fila por fila.

### 15.5 Alcance P0 cerrado

| Tema | Decisión |
| --- | --- |
| Grupos | Espacios personales y parejas de **exactamente dos**. Crear grupos de 3 o más no se habilita en MVP-1, pero datos, membresías, permisos y cálculos se modelan para N. Grupos N = P1. |
| Repartos | 50/50, porcentaje personalizado e importe personalizado. Nunca se asume 50/50. «Porcentaje 55/45» es configurable, no proporcional a ingresos. |
| Liquidaciones | `net = pagado − corresponde ± liquidaciones`. Parciales permitidas. Sugerencia determinista deudor → acreedor. **Nunca** se crea una transferencia; Juntia solo registra la liquidación declarada. |
| Presupuestos | Opcionales. Cualquiera de los dos crea, edita o desactiva, con autor, fecha e historial. **Sin segunda aprobación** ni activación automática. Ediciones concurrentes protegidas sin sobrescritura silenciosa. |
| Autenticación | Supabase Auth con **correo y contraseña**, verificación de correo y recuperación por enlace seguro. Sin Google/Apple, sin magic link independiente, sin passkeys, sin MFA propio. Sin enumeración de cuentas. |
| Invitaciones | Solo la propietaria invita. Caducidad de **7 días**, token de **un solo uso** guardado como hash, **una invitación activa** por pareja, asociada al correo y aceptable solo por una cuenta verificada con ese correo. Enlace compartido a mano, sin correos propios. |
| Perfil | Nombre visible editable; correo visible y no editable; avatar con inicial y color del sistema, sin foto. |
| Preferencias | Solo Claro/Oscuro/Sistema. COP fijo. Sin reparto por defecto, color editable, moneda ni notificaciones. |
| Exportación | **JSON + CSV** de lo autorizado (nunca privados del otro, tokens ni datos internos). No es restauración. |
| Mover a Pareja | Una transacción atómica e idempotente anula el gasto privado y crea el compartido, con auditoría; el pagador original se mantiene; nunca hay dos gastos activos. Deshacer solo inmediato y solo si el servidor confirma que no hay dependencias. No existe «mover a Yo» general en P0. |
| Gasto con meta | El gasto real se registra de inmediato junto con el uso de fondos **propios**. Los fondos del otro integrante se piden por cantidad exacta; mientras está pendiente no se descuentan ni cuentan como financiación, **no vence** y no es una transferencia. Si se rechaza o cancela, el gasto permanece. |

### 15.6 Bloqueos y verificaciones: tres categorías

Agrupar todo lo pendiente bajo «bloqueos de lanzamiento» degradaba verificaciones que §10.1 y §10.3 tratan como bloqueantes de slice. Se separan en tres categorías con consecuencias distintas.

**Advertencia de jerarquía.** El encuadre de `docs/design/HANDOFF_CLAUDE_CODE.md` («bloquean el lanzamiento, no la implementación») **no releva** de §10.1 («Base de datos/seguridad: RLS, invitaciones, idempotencia, escritura atómica» = **Bloqueante**) ni de §10.3 («Cálculos y RLS pasan las pruebas correspondientes»). **Ninguna verificación de seguridad, autorización o atomicidad se pospone al lanzamiento.** Donde el handoff y el maestro difieran, manda el maestro.

#### 15.6.1 Bloqueo legal de lanzamiento

1. **Eliminación de cuenta.** Se comunica en la interfaz como no disponible. Requiere un procedimiento real, verificable y revisado legalmente antes de declarar el lanzamiento privado. Bloquea **declarar el lanzamiento privado**, no el desarrollo.

> **Enmienda del 17 de noviembre de 2026** (decisión 24.8, Q8 de la especificación 005). La eliminación de cuenta en la interfaz, con su revisión legal, y los pendientes de la decisión 16 (términos legales, correo propio, apertura del registro y enumeración por la API de Auth, 16.16) **aplican al lanzamiento público**, no a MVP-1. En MVP-1 vale un **procedimiento manual de eliminación**, documentado, ensayado en `juntia-dev` y verificable (`specs/005-gate-mvp-1/contracts/account-deletion.md`); la interfaz sigue diciendo que la eliminación no está disponible en la app y explica cómo pedirla. La revisión legal se exige antes de abrir la app a terceros. El procedimiento es una operación administrativa excepcional, con las notas fechadas del 18 de noviembre de 2026 en ADR-007, ADR-010 y ADR-013 (decisión 25.3).

#### 15.6.2 Dependencia técnica a investigar durante ingeniería

No bloquea por sí sola; se resuelve dentro del slice que la necesita y su resultado se documenta allí.

1. View Transitions con App Router y back-swipe de iOS.
2. Detección de luminancia para el scrim de las fotos de meta. **No aplica a MVP-1** (decisión 24.13, 17 de noviembre de 2026): las metas no tienen foto en MVP-1 y esta dependencia pasa a MVP-2, con ADR-014.
3. Teclado nativo en Android con teclados de terceros.
4. Rendimiento del abanico de metas (GoalStack) en gama media.

#### 15.6.3 Verificación que bloquea la aceptación del slice

Bloqueante según §10.1 y §10.3. No se acepta el slice sin la prueba ejecutada y su salida real registrada.

1. Atomicidad de la conversión privado → compartido (ADR-001): transacción única, concurrencia y RLS del registro anulado.
2. Idempotencia de las escrituras que mueven dinero.
3. `goal_usage_confirmations`: bloqueo sin consentimiento y revalidación al confirmar.
4. RLS de metas privadas y compartidas.
5. **Registro inicial del gasto con meta.** El gasto real, el uso de **fondos propios** y sus asignaciones se escriben en **una sola operación atómica e idempotente**. No espera ninguna aprobación.
6. **Autorización posterior de fondos ajenos.** El uso de fondos del otro integrante se registra en una **transacción separada**, atómica e idempotente, que vincula la financiación al gasto **ya existente**, revalidando permisos, saldos y estado de la meta. La meta nunca queda negativa. Si se rechaza o cancela, el gasto permanece. Mientras la solicitud está pendiente, esos fondos **no se descuentan ni cuentan como financiación**.
7. Protección de ediciones concurrentes de presupuesto, sin sobrescritura silenciosa.

La **confirmación técnica de capacidades de Supabase** que antes figuraba como bloqueo de lanzamiento no es un pendiente de lanzamiento ni una investigación abierta: sus tres partes —flujos atómicos, idempotencia y RLS de metas— se corresponden una a una con los puntos 1 a 6 de **15.6.3** y se resuelven ejecutando esas verificaciones. No queda nada de ella en 15.6.2, que recoge solo dependencias de presentación e interacción.

### 15.7 Umbrales de rendimiento que bloquean la aceptación

CLS = 0 en las cargas con skeleton de las rutas clave · INP < 200 ms al abrir Anotar y al guardar · mediana < 10 s para registrar un gasto habitual en teléfono real tras el onboarding (US-12) · sin scroll horizontal en 360, 390, 430, 1024 y 1440 · objetivos táctiles ≥ 44 px. Lighthouse 95+ sigue siendo aspiracional y **no** reemplaza estos umbrales. **Verificado hasta ahora: nada.** No se ejecutó ninguna medición durante la fase de diseño.

> **Excepción para MVP-1 del 19 de noviembre de 2026** (§15.10, decisión 26.1). El CLS = 0 admite un único residuo: el de las fuentes que llegan tarde. En Chromium, con CPU y red lentas, son 3–4 de cada 50 cargas de Plan, Metas y Balance, con CLS ≤ 0,025. En Firefox, el primer pintado de `/crear-cuenta` a 390. Safari da 0. D-01 no cambia y la excepción se revisa después de MVP-1. Fuera de ese residuo, el umbral sigue bloqueando.

> **Enmienda del 29 de noviembre de 2026** (§15.10, decisión 31). Los umbrales no cambian. Cambia en qué nivel se comprueban los que necesitan un teléfono real o un Mac: la mediana < 10 s de US-12 en teléfono real pasa a la validación por uso real (nivel B, 31.3), y el CLS en un iPhone real con el Mac, al gate de apertura al público (nivel C, 31.4). Ninguno se da por superado. Los umbrales de laboratorio y de CI siguen bloqueando la aceptación técnica (nivel A).

### 15.8 Lo que esta actualización NO cambia

Siguen vigentes sin modificación: DEC-R01 (presupuesto opcional, `null` ≠ cero), DEC-R17 (no afirmar «te alcanza»), DEC-G01..G03 y G05..G06, los ADR-001 a ADR-010 de §12.2, las exclusiones del MVP-1 de §2.4 y §12.4, la arquitectura de §7, el gate humano conjunto de §10.4 y la definición de terminado de §10.3.

### 15.9 Interpretación formal de [A], [P] y [V]

Las etiquetas del paquete de `docs/design/` no son decorativas. Significan:

- **[A] — aprobado.** Decisión de diseño cerrada. Se implementa tal cual.
- **[P] — propuesta** de refinamiento. Requiere **gate humano** antes de implementarse **cuando afecte al alcance de una especificación**. No se cierra dentro de un PR de código (coherente con `AGENTS.md` punto 17).
- **[V] — verificación pendiente.** Nunca se considera ejecutada. Se resuelve ejecutándola y pegando la salida real.

Aprobar la dirección I2 · Bosque & Arena **no** convirtió los `[P]` en decisiones cerradas.

#### Inventario completo de [P]

Barrido de los seis documentos de `docs/design/` (etiqueta literal `[P]` y columna `P` de la tabla de trazabilidad del handoff). Se clasifica cada propuesta en **dos ejes distintos**:

- **¿Afecta al alcance?** — ¿determina qué funcionalidad o componente debe construir una especificación?
- **¿Requiere aprobación antes de implementar?** — ¿es una elección todavía marcada como propuesta que nadie ha aprobado?

> «No» en la columna de alcance significa únicamente que la propuesta no cambia las fronteras funcionales de una especificación. **No significa aprobación automática.** Una propuesta visual debe estar respaldada por una decisión aprobada, o resolverse por revisión humana, antes de su implementación definitiva. Cuando el maestro ya cerró la elección —como Phosphor en §15.2— no requiere otra aprobación aunque el documento importado conserve `[P]`.

**El mecanismo es ligero.** Una propuesta **visual** se aprueba **viendo la pantalla construida** en la revisión del PR del slice: no necesita ADR ni un gate propio. Solo van a ADR las propuestas significativas o difíciles de revertir (`AGENTS.md` punto 17). **No hay 17 ADR ni 17 gates**; hay una revisión humana por slice que cubre los `[P]` que ese slice toca.

| Elemento | Archivo | Por qué está marcado como propuesta | ¿Afecta al alcance? | ¿Requiere aprobación antes de implementar? |
| --- | --- | --- | --- | --- |
| SharedBalance / «Balance pagó vs. corresponde» | COMPONENT_SPECIFICATIONS.md §SharedBalance · HANDOFF_CLAUDE_CODE.md, tabla | La codificación de la barra (pagó vs. corresponde, tramos de liquidado y recibido) se propuso en esta fase y no se validó con los dos usuarios. | **Sí** — P0-2 | **Sí** — al revisar la pantalla de Balance |
| GoalStack / «Pila tipo Wallet» | COMPONENT_SPECIFICATIONS.md §GoalStack · HANDOFF_CLAUDE_CODE.md, tabla | El patrón de pila con gestos es una propuesta de presentación; existe la alternativa de lista. Depende además del rendimiento (15.6.2). | **Sí** — P0-3 | **Sí** — pila vs. lista es una elección de producto |
| ChangePreview | COMPONENT_SPECIFICATIONS.md §ChangePreview | Componente propuesto para previsualizar cifras antes/después; no está exigido por ninguna historia del maestro. | **Sí** — P0-2 / P0-3 | **Sí** — decide si el componente existe |
| FundingLedger (reparto ≠ fondos) | COMPONENT_SPECIFICATIONS.md §FundingLedger | Separar «reparto del gasto» de «fondos de la meta» en dos bloques es una propuesta de UI sobre reglas aprobadas (DEC-G01..G06). | **Sí** — P0-3 | **Sí** — al revisar la pantalla |
| ConfirmationBadge y solicitud pendiente | COMPONENT_SPECIFICATIONS.md §ConfirmationBadge | Los estados y su redacción se propusieron aquí; la regla de fondo (no vence, no es transferencia) sí está aprobada en §15.5. | **Sí** — P0-3 | **Sí** — redacción de estados de dinero |
| PlanningNote (destinado neto) | COMPONENT_SPECIFICATIONS.md §PlanningNote | Forma concreta de presentar DEC-G04 como nota secundaria. La fórmula es [A] (§15.4); su presentación es propuesta. | **Sí** — P0-3 | **Sí** — DEC-G04 es sensible (§15.4) |
| Sección Cuenta completa: AccountButton, ProfileHeader, AccountMenuItem, ThemeSelector, CoupleStatus, SensitiveActionConfirmation, LimitNote | COMPONENT_SPECIFICATIONS.md §Cuenta | La sección entera se marcó propuesta. La **navegación** a Cuenta sí está aprobada (§15.3); la anatomía de sus siete componentes no. | **Sí** — P0-1 (perfil, apariencia) y P0-2 (pareja) | **Sí** — al revisar las pantallas de Cuenta. **Aprobada** la anatomía el 4 de noviembre de 2026 (§15.10, decisión 16) |
| Persistencia del tema (`profiles` + cookie) | COMPONENT_SPECIFICATIONS.md §ThemeSelector | Marcada `[P][V]`: mecanismo propuesto **y** sin validar. | **Sí** — P0-1 | **Sí** — y además hay que ejecutar el `[V]`. **Aprobada** el 4 de noviembre de 2026 (§15.10, decisión 16); el `[V]` sigue pendiente |
| Anotar gasto (flujo E1–E5) | COMPONENT_SPECIFICATIONS.md §Anotar gasto (flujo) | El guion de cinco estados es propuesta; el maestro §11 solo exige un Expense Flow animado y reversible. | **Sí** — F0-b pendiente y P0-1 | **Sí** — es el flujo central del producto. **Aprobado** en su versión privada el 4 de noviembre de 2026 (§15.10, decisión 16) |
| Teclado nativo para el monto (`inputmode="numeric"`) | COMPONENT_SPECIFICATIONS.md §Anotar gasto · HANDOFF_CLAUDE_CODE.md, tabla | Elección de entrada propuesta; depende del comportamiento real en Android (15.6.2). | **Sí** — P0-1 | **Sí** — junto con la fila siguiente. **Aprobado** el 3 de noviembre de 2026 (§15.10, decisión 11) |
| Teclado propio descartado | HANDOFF_CLAUDE_CODE.md §Accesibilidad | El descarte es una propuesta, no una decisión registrada en el maestro. Es la cara opuesta del punto anterior. | **Sí** — P0-1 | **Sí** — se aprueba junto con la fila anterior. **Aprobado** el 3 de noviembre de 2026 (§15.10, decisión 11) |
| Personas configurables, escalables a N (+ patrón) | DESIGN_SYSTEM.md §1.2 · HANDOFF_CLAUDE_CODE.md, tabla | Tokens `person.1–6` y patrón de tramo pensados para N, cuando P0 es pareja de exactamente dos (§15.5). | No — P0 se implementa con `person.1–2` | **Sí** — el patrón de tramo y `person.3–6` no están aprobados; en P0 simplemente no se usan |
| Sara lila → petróleo; Hogar lavanda → azul tenue; superficie oscura #1C1F20 → #191C1F | DESIGN_SYSTEM.md §4 · HANDOFF_CLAUDE_CODE.md, tabla | Cambios de paleta propuestos respecto a I2 y al maestro. | No — cambia valores de token, no fronteras funcionales | **Sí** — propuesta visual ya codificada en `DESIGN_SYSTEM.md`; se aprueba viendo la pantalla |
| Gasto, ingreso y liquidación en tinta | DESIGN_SYSTEM.md §4 · HANDOFF_CLAUDE_CODE.md, tabla | Propuesta de codificación cromática para evitar que ahorro e ingreso compartan verde. | No — cambia valores de token, no fronteras funcionales | **Sí** — propuesta visual ya codificada en `DESIGN_SYSTEM.md`; afecta a cómo se lee el dinero |
| Cuenta reutiliza los fondos de categoría para sus fichas de ícono | DESIGN_SYSTEM.md §4 | Reutilización propuesta; no crea tokens nuevos. | No | **Sí** — propuesta visual ya codificada en `DESIGN_SYSTEM.md`; se aprueba viendo la pantalla |
| Stack de UI sugerido (Phosphor + `AppIcon`, Motion for React, `next/font`) | HANDOFF_CLAUDE_CODE.md §Stack de UI sugerido | Marcado propuesta en el handoff, pero **Phosphor con `AppIcon` ya está cerrado** por §15.2 y el stack por §7.1/§15. Prevalece el maestro: aquí `[P]` no reabre nada. | No | **No** — el maestro ya cerró la elección (§15.2, §7.1) |
| Spline Sans Mono para metadatos (`meta.mono`) | DESIGN_SYSTEM.md §1.4 | Elección del gestor dentro de la decisión 14 (§15.10); los fundadores aprobaron Brygada 1918 y Onest, no la monoespaciada. Añadida el 4 de noviembre de 2026. | No — cambia la familia de un token, no fronteras funcionales | **Sí** — se aprueba viendo las capturas del PR de implementación de la decisión 14. **Aprobado** el 4 de noviembre de 2026 (§15.10, decisión 14) |
| Texto ampliado hasta 200% | HANDOFF_CLAUDE_CODE.md §Accesibilidad | Comportamiento responsive propuesto (filas a 2 líneas, segmentados apilados, importes con clamp). | No — refinamiento de un requisito ya obligatorio | **No** — el requisito (200% sin pérdida) ya es obligatorio; la técnica se valida probándola, no aprobándola. **Técnica decidida** el 11 de noviembre de 2026: todo el texto en `rem` (F13; decisión 23.1), con la excepción F79-3 |

**Total: 18 elementos distintos.** **11 afectan al alcance** de alguna especificación de P0. **16 requieren aprobación antes de implementarse**; las dos excepciones son el stack de UI (cerrado por §15.2 y §7.1) y el texto ampliado al 200% (requisito ya obligatorio). Los cinco elementos con alcance **No** y aprobación **Sí** —las tres propuestas de paleta, el patrón de personas y la monoespaciada de la decisión 14— son el motivo de que los dos ejes estén separados.

**Estado.** La tabla conserva la clasificación original. Desde entonces se han cerrado, con la decisión 20 (§15.10), SharedBalance, ChangePreview (solo en Mover a Pareja) y la versión compartida de Anotar, aprobados en su forma, con la aprobación final en pantalla en los PR de implementación de P0-2. Antes se habían cerrado las dos filas del teclado del monto (§15.10, decisión 11) y se ha añadido y cerrado la fila de Spline Sans Mono (§15.10, decisión 14; aprobada el 4 de noviembre de 2026), y se han cerrado Anotar, la sección Cuenta y la persistencia del tema (§15.10, decisión 16; el `[V]` del tema sigue pendiente). Con la decisión 22 se aprobaron en su forma GoalStack, FundingLedger, ConfirmationBadge y PlanningNote, con la aprobación final en pantalla prevista en los PR C, D y E de P0-3 (la de D y E, dada el 11 de noviembre de 2026: 004-T069 y T081). La técnica del texto ampliado al 200 % quedó decidida el 11 de noviembre de 2026: todo el texto en `rem` (F13, decisión 23.1); el requisito sigue siendo obligatorio y se comprueba en el barrido. Los demás `[P]` siguen abiertos y se aprueban viendo la pantalla en la revisión de S1–S5 de P0-4. Los documentos importados de `docs/design/` mantienen su marca `[P]`, como en el caso de Phosphor: prevalece el maestro.

**Conciliación con el barrido.** `grep -rn "\[P\]" docs/design/` devuelve 23 líneas: 17 marcas de elemento (10 en `COMPONENT_SPECIFICATIONS.md`, 4 en `DESIGN_SYSTEM.md`, 3 en `HANDOFF_CLAUDE_CODE.md`), 2 líneas de leyenda (`BRAND_FOUNDATION.md`, `COMPONENT_SPECIFICATIONS.md`) y 4 líneas de `docs/design/README.md` que explican la etiqueta. Las 6 filas con columna `P` de la tabla de trazabilidad del handoff (líneas 144, 145, 146, 154, 156, 157) **no añaden elementos nuevos**: son los mismos de `COMPONENT_SPECIFICATIONS.md` y `DESIGN_SYSTEM.md` vistos desde los tokens. La tabla tiene 18 elementos y el barrido, 17 marcas: la fila de Spline Sans Mono está cerrada y ya no tiene marca literal en `DESIGN_SYSTEM.md`. Las dos filas del teclado, también cerradas, sí la conservan, porque su `[P]` venía del paquete importado; el de Spline Sans Mono lo puso la decisión 14 y se quitó al aprobarla.

#### Cómo se cierra un [P]

Quien redacte la especificación de un slice lista los `[P]` que toca y su clasificación en los dos ejes.

- Un `[P]` que **afecta al alcance** se resuelve **antes** de escribir la especificación: determina qué se construye.
- Un `[P]` que solo **requiere aprobación** se resuelve **en la revisión del PR del slice**, viendo la pantalla construida. No necesita ADR ni gate previo.
- Solo va a un ADR en `docs/adr/` la resolución significativa o difícil de revertir (`AGENTS.md` punto 17).

Un `[P]` no se da por cerrado dentro de un PR de código sin que una persona lo apruebe explícitamente en la revisión.

### 15.10 Decisiones de los fundadores del 3 de noviembre de 2026

Tomadas por los dos fundadores en la hoja de decisiones previa a la especificación 001, con contexto, capturas del diseño y opciones. Las diez coinciden con la recomendación del gestor y no llevan notas. Las decisiones 11 a 30 se tomaron después, por separado, y se registran debajo de la tabla. Esta sección es su registro; lo que cambian en otros documentos se aplicó en el mismo PR.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 1 | ADR-011, pruebas y CI | **Aprobado, con pgTAP** | ADR-011 pasa a Aceptado. Las pruebas de RLS se escriben en SQL plano con pgTAP, después de verificar qué forma del claim usa la versión de Supabase del stack (su pregunta abierta 1 queda cerrada con esa condición) |
| 2 | ADR-012, Spec Kit en parte | **Aprobado** | ADR-012 pasa a Aceptado. Sigue el PR de inicialización con las condiciones del propio ADR |
| 3 | Protección de `main` | **Protección local ahora; plan de pago de GitHub antes de datos reales.** Revisada el 4 de noviembre de 2026: **sin plan de pago**, y la protección local pasa a ser la definitiva | Regla de denegación en `.claude/settings.json` y hook `pre-push` versionado. Más débiles que una protección de servidor (ADR-012 §5). Con la revisión del 4 de noviembre, los fundadores aceptan ese riesgo de forma explícita: `main` no tiene protección de servidor, tampoco con datos reales, y depende de la disciplina de `AGENTS.md` 14a |
| 4 | Balance en escritorio | **Destino propio** | §15.3: quinto destino solo en escritorio. Se añade al mapa semántico de iconos |
| 5 | Contexto a 1024 | **Selector arriba a la derecha del contenido** | §15.3. Sin popover desde el rail |
| 6 | Tema en el sidebar | **Solo en Mi cuenta › Apariencia** | §15.3. El sidebar no lleva control de tema |
| 7 | Expense Flow | **En la especificación de P0-1, conectado al servidor** | §15.1: F0-b se reparte entre la 001 y P0-1 |
| 8 | Mi cuenta en la 001 | **Acceso mínimo a `/cuenta`** | La anatomía de `AccountButton` sigue siendo `[P]` (§15.9) y se aprueba con P0-1, cuando haya una persona con sesión |
| 9 | Rutas sin datos en la 001 | **Estados vacíos diseñados** | Actividad, Metas y Plan muestran su estado vacío real. Nada de datos de ejemplo en la navegación |
| 10 | Selector Yo/Nosotros en la 001 | **Funciona y recuerda el contexto, sin animación** | La transición S1 llega con los datos de pareja, en P0-2 |

#### Decisión 11: teclado del monto

Tomada por los fundadores el mismo día, antes de lanzar la especificación 001, y comunicada al gestor en conversación, sin hoja de decisiones. `AmountInput` es uno de los primitivos que el handoff asigna a la 001, y dependía de dos `[P]` que afectan al alcance (§15.9). El gestor recomendó mover `AmountInput` a P0-1. **Los fundadores eligieron mantenerlo en la 001.**

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 11 | Teclado del monto | **Teclado nativo (`inputmode="numeric"`); teclado propio descartado** | Se cierran las dos filas del teclado en §15.9. `AmountInput` se construye en la 001 como primitivo, según `docs/design/COMPONENT_SPECIFICATIONS.md` §Input (Monto) |

Lo que esta decisión **no** cierra:

- **El comportamiento en Android con teclados de terceros** sigue siendo la dependencia técnica 3 de §15.6.2. Se investiga dentro de P0-1, con la hoja de Anotar real, junto con la verificación `[V]` de la altura del teclado (`visualViewport`) de `docs/design/RESPONSIVE_SPECIFICATIONS.md`. Si el resultado obliga a cambiar la entrada, el cambio vuelve a los fundadores.
- **El uso de `AmountInput` en la 001.** Anotar sigue abriendo solo el aviso de que el registro llega con P0-1, sin campos que aparenten guardar (bloque siguiente). La especificación 001 decide cómo se verifica un primitivo que el shell todavía no muestra, en la capa más baja que detecte el fallo (ADR-011).

#### Decisión 12: aceptación por etapas de la 001

Tomada por los fundadores el 3 de noviembre de 2026, durante la revisión del PR D de la 001 (verificación y cierre). Cuatro verificaciones de la fase 10 de `specs/001-frontend-foundation/tasks.md` necesitan un dispositivo que los fundadores no tienen o un proyecto de Vercel que todavía no existe. Los dos fundadores usan iPhone y ninguno tiene Android.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 12 | Cierre de la 001 con verificaciones que necesitan dispositivo o Vercel | **Aceptación por etapas** | La 001 se acepta sin T072–T075. Esas cuatro verificaciones pasan a ser **criterios de aceptación obligatorios de P0-1**: P0-1 no se acepta si alguna sigue sin salida real, **salvo una excepción formal** de las que se describen debajo |

**La 001 se acepta cuando se cumplen todas:**

1. CLS = 0 en todas las cargas medidas, incluida la repetición ampliada de al menos 40 cargas, sin redondear (§15.7).
2. Los dos fundadores aprobaron la revisión visual (SC-001) y entienden sin ayuda que la versión todavía no guarda datos (SC-008).
3. Las demás tareas de la fase 10 tienen salida real y el CI está en verde.

**Lo que hereda P0-1:**

| Verificación | Dueño | Cuándo |
| --- | --- | --- |
| T072 · Superficie interna en Vercel, parte 1: **aislamiento en producción** (HTML y RSC sin fuga, 404) | Gestor | Justo después del primer despliegue de producción y antes de que nadie use un despliegue. Sin excepción posible: es un control de aislamiento (§15.6; ADR-011 §8). **Hecha el 4 de noviembre de 2026** |
| T072, parte 2: **aislamiento en preview** (un host no autorizado sobre un preview responde 404, la segunda barrera de `isAllowedInternalHost`) | Gestor, con un alias de prueba **no productivo** del tipo `*.vercel.app` que asigna la dueña; nunca el dominio de producción | **Al disponer del primer preview real y antes de que nadie use un preview.** Sin excepción posible: es un control de aislamiento (ADR-011 §8). El preview necesita un commit de la dueña (decisión 13, regla 3) |
| T072, parte 3: **funcionamiento en preview** (la superficie da 200 por las URL de despliegue y de rama) | Fundadores, con sesión en Vercel | Antes de aceptar P0-1. Aplazada por decisión de los fundadores del 4 de noviembre de 2026: comprueba que la superficie se ve donde debe y no es un control de aislamiento |
| T073 · Contraste en dispositivo (iPhone) | Fundadores | Antes de aceptar P0-1; se puede adelantar en cualquier momento |
| T074 · Sombras táctiles en un Android de gama media | Fundadores | Antes de aceptar P0-1. Admite excepción formal si no hay un Android disponible |
| T075 · VoiceOver con el flujo real de Anotar | Fundadores | Al cerrar P0-1. Sin excepción posible, porque los fundadores tienen iPhone |
| T075 · TalkBack con el flujo real de Anotar | Fundadores | Al cerrar P0-1. Admite excepción formal si no hay un Android disponible |
| CLS = 0 fuera de Chromium: Firefox y WebKit con el arnés R2 | Gestor | Antes de aceptar P0-1. Sin excepción posible. El mecanismo que da CLS = 0 en la 001 (`<link rel="expect" blocking="render">`) lo soporta Safari desde la 18.2, pero no Firefox ni Safari anterior; en la 001 solo se demostró en Chromium |
| CLS en un iPhone real | Fundadores | Antes de aceptar P0-1. Admite excepción formal si no hay un Mac para el inspector web de Safari |
| Respaldo tipográfico de la fuente de interfaz en Android (Onest desde la decisión 14) | Fundadores | Antes de aceptar P0-1. Admite excepción formal si no hay un Android disponible |

**Excepción formal.** Solo la admiten las filas que lo dicen —T074, la parte de TalkBack de T075, el CLS en un iPhone real y el respaldo tipográfico en Android—, y solo cuando falta el dispositivo o el equipo que nombran. Los **dos fundadores** la aprueban antes de aceptar P0-1. Se registra en la evidencia de P0-1 con estos datos:

- la verificación que no se ejecutó;
- el motivo;
- el riesgo residual;
- la mitigación (por ejemplo, axe y la emulación de Android en Chrome, aunque no la sustituyen);
- quién la revalida y cuándo, a más tardar antes del lanzamiento MVP-1.

Su estado es **«EXCEPCIÓN APROBADA»**, nunca «verificado» ni «superado».

**Lo que no cambia.** Ningún umbral se mueve. Una verificación aplazada no se presenta como superada: queda «pendiente: motivo» hasta tener salida real (`AGENTS.md` 12). La especificación de P0-1 copia esta tabla entre sus criterios de aceptación. La aceptación por etapas como regla general de pruebas está en ADR-011 §8.

#### Decisión 13: dueño del repositorio y cuenta de despliegue

Tomada por los dos fundadores el 4 de noviembre de 2026. La causa son dos límites:

- **Vercel Hobby no despliega repositorios privados de una organización de GitHub.** Eso chocaba con §7.1 («Vercel Hobby») mientras el repositorio estaba en `juntia-labs`.
- **Los minutos de GitHub Actions y las cuotas de Vercel se cobran al dueño.** En la cuenta personal del primer fundador, Juntia compartía bolsa con otro proyecto suyo, que ya las supera.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 13 | Dueño del repositorio y cuenta de despliegue | **`flashwp3-ctrl/juntia`**, repositorio privado en la cuenta personal de **la segunda fundadora**, y **su propia cuenta Vercel Hobby** | El repositorio y el despliegue quedan bajo su titularidad, con sus propios minutos de Actions y sus propias cuotas de Vercel. El primer fundador colabora como colaborador con permiso de escritura. `juntia-labs/juntia` redirige al nuevo dueño; los enlaces históricos no se reescriben |

**Reglas que se derivan:**

1. **Autoría honesta.** Cada fundador firma sus commits con su propia identidad de Git. Los commits de los agentes llevan la identidad del fundador que los opera, hoy el primero (`alejandrowp3`). Los commits no se atribuyen artificialmente a la dueña de la cuenta para que desplieguen.
   - *Corrección registrada:* los commits `6789d95` y `2028875`, de los PR #23 y #24, salieron con la identidad de `flashwp3-ctrl` por una regla anterior a esta redacción. No se reescriben, porque eso exigiría force-push, y quedan anotados aquí.
2. **Despliegue de producción.** Hobby solo despliega los commits de un repositorio privado cuyo autor es la dueña de la cuenta. Por eso **los merges a `main` los hace la cuenta `flashwp3-ctrl` y siempre con «Create a merge commit»**: es el único método que crea un commit nuevo cuyo autor es quien mergea. «Squash and merge» atribuye el commit al autor del PR y «Rebase and merge» conserva los autores originales, así que ninguno de los dos garantiza el despliegue. Mientras Juntia use Hobby, la dueña **deshabilita «Allow squash merging» y «Allow rebase merging»** en Settings › General › Pull Requests, para que no se puedan elegir por error. En el primer despliegue real se comprueba que Vercel reconoce a la dueña como autora del HEAD de `main`; si no la reconoce, la regla se revisa antes de seguir.
3. **Previews.** El preview de un PR cuyo último commit no es de la dueña queda bloqueado en Hobby. Cuando hace falta uno, la segunda fundadora añade un commit propio a la rama del PR, que puede ser vacío (`git commit --allow-empty`). Es una estrategia por comprobar, no probada: su funcionamiento se verifica al configurar el proyecto y se registra con su salida. Si los dos necesitan previews automáticos de forma habitual, se pasa a Vercel Pro, que despliega commits de cualquier miembro del equipo.
4. **Protección de `main`.** GitHub Free no ofrece protección de ramas en repositorios privados de una cuenta personal. Se mantiene la barrera local de `AGENTS.md` 14a. Los fundadores decidieron el 4 de noviembre de 2026 **no contratar GitHub Pro** (decisión 3, revisada): la protección local es la definitiva.
5. **T072** (decisión 12) tiene tres partes. El aislamiento en producción se ejecuta justo después del primer despliegue y antes de compartir la URL. El aislamiento en preview se ejecuta con el primer preview real, antes de usarlo. El funcionamiento en preview se ejecuta antes de aceptar P0-1. Las dos partes de preview usan la regla 3.

> **Nota del 18 de noviembre de 2026** (decisión 25.1). El repositorio `flashwp3-ctrl/juntia` es **público** desde el 18 de noviembre de 2026. El dueño y la cuenta de despliegue no cambian, y las reglas 1 a 3 siguen vigentes mientras los fundadores no decidan otra cosa. La regla 4 se apoyaba en que GitHub Free no ofrece protección de ramas en un repositorio **privado**; en uno público sí la ofrece. **Decisión de los fundadores del 18 de noviembre de 2026: «No por ahora».** `main` sigue sin protección de servidor aunque ahora se podría proteger, y el proceso no cambia: el gate en verde antes de mergear, los merges los hacen los fundadores y vale la barrera local de `AGENTS.md` 14a.

#### Decisión 14: tipografía de marca

Tomada por los dos fundadores el 4 de noviembre de 2026, después de una comparativa de 10 fuentes de interfaz y 7 parejas completas, aplicadas sobre pantallas reales en claro y oscuro. La auditoría de Impeccable de la 001 marcó **Instrument Serif y Geist** como fuentes sobreusadas, y los fundadores decidieron diferenciar Juntia de esa estética frecuente sin perder legibilidad.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 14 | Tipografía de marca | **Brygada 1918** para los titulares (antes Instrument Serif) y **Onest** para la interfaz y las cifras (antes Geist). Para los metadatos (antes Geist Mono), **Spline Sans Mono**: propuesta del gestor, aprobada por los fundadores el 4 de noviembre de 2026 viendo las capturas del PR #32 (punto 4) | Sustituye la tipografía [A] de `BRAND_FOUNDATION.md` §6 en titulares, interfaz, cifras y metadatos. Las tres fuentes pasan el detector `overused-font` de Impeccable, tienen licencia OFL en Google Fonts y soportan el español; Onest tiene cifras tabulares. Brygada aporta pesos 400–700 con itálicas reales, y así la jerarquía de titulares ya no depende solo del tamaño |

**Qué cambia y dónde:**

1. **Documentos de marca:** `BRAND_FOUNDATION.md` §6, `DESIGN_SYSTEM.md` §1.4, `HANDOFF_CLAUDE_CODE.md` y `COMPONENT_SPECIFICATIONS.md` nombran las fuentes nuevas en este PR. La **escala** de `DESIGN_SYSTEM.md` §1.4 (tamaños, interlineados y tracking) conserva por ahora los valores de Instrument Serif y Geist. El PR de implementación la recalibra para cada fuente y actualiza la tabla. **Estado:** la escala se recalibró el 4 de noviembre de 2026 en el PR de implementación (#32); ver `DESIGN_SYSTEM.md` §1.4.
2. **Implementación,** en un PR de Claude Code porque toca la composición del shell. Incluye:
   - las fuentes en `next/font`;
   - un respaldo calibrado por peso para mantener CLS = 0, como en D-01;
   - la escala en `tokens.css`;
   - el arnés de CLS, axe y capturas a 390 y 1440 px en los dos temas, que los fundadores vuelven a aprobar.
3. **Claude Design:** los comps DS v1 01, 02 y 04 cambian de fuentes para que P0-1 nazca con la tipografía nueva. La anatomía no cambia.
4. **Spline Sans Mono** fue una propuesta del gestor: solo aparece en fechas y referencias. Los dos fundadores la **aprobaron** el 4 de noviembre de 2026 viendo las capturas del PR de implementación (#32). Su `[P]` queda cerrado en `DESIGN_SYSTEM.md` §1.4 (fila `meta.mono`) y en el inventario de §15.9.

**Lo que no cambia:** la paleta y los tokens de color de I2, la anatomía de los componentes y las cifras tabulares (`tabular-nums` global). La verificación heredada «respaldo tipográfico en Android» (decisión 12) pasa a aplicarse a Onest.

#### Decisión 15: acceso a datos

Tomada por los dos fundadores el 4 de noviembre de 2026, después de tres rondas de revisión adversarial de ADR-013 (PR #34). Cierra el pendiente de acceso a datos que figuraba al final de esta sección.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 15 | Acceso a datos | **ADR-013: `supabase-js` con `@supabase/ssr` y funciones de Postgres, sin ORM en P0** | ADR-013 pasa a Aceptado. La API solo expone `public`, con vistas `security_invoker` y funciones de entrada. Las tablas viven en `juntia_data` y las funciones que escriben dinero en `juntia_private`, como `security definer` propiedad de `juntia_writer`, un rol sin `BYPASSRLS`: la RLS se sigue aplicando con la identidad de quien llama. Ninguna escritura directa sobre las tablas de dinero ni de membresía. Idempotencia y bloqueo del agregado en cada operación, importes como texto en la frontera y `pg_graphql` desactivado |

**Condición:** la verificación `[V]` 1 de ADR-013, que comprueba el mecanismo de `juntia_writer` en la versión de Supabase del stack, se ejecuta con la primera migración de P0-1 y **antes** de la primera función de dinero. Si falla, ADR-013 se reabre; no se sustituye por funciones propiedad de `postgres`.

#### Decisión 16: alcance de P0-1

Tomada el 4 de noviembre de 2026 sobre la hoja de decisiones de P0-1, en las doce primeras con la recomendación del gestor. Las 16.13 a 16.15 salieron de la revisión adversarial del PR #35; en la 16.13 los fundadores eligieron permitir fechas futuras, frente a la recomendación de no permitirlas. El primer fundador la aprobó en la conversación con el gestor; la segunda fundadora la confirma con el merge del PR de la especificación 002. La especificación 002 (`specs/002-cuentas-y-gastos-privados/spec.md`, «Clarifications») las aplica.

| # | Tema | Elección |
| --- | --- | --- |
| 16.1 | Forma | Una especificación, la 002, con cuatro PR de implementación seguidos: A, base de datos, seguridad y dinero; B, acceso y Mi cuenta; C, Inicio, Actividad y Exportar; D, Anotar, editar y eliminar, más las verificaciones heredadas (orden de C y D según la 16.18) |
| 16.2 | Anotar E1–E5 `[P]` | Aprobado en su versión privada, sin «Pagó», «Participan» ni «Reparto» |
| 16.3 | Ingresos | Selector «Gasto o Ingreso» en Anotar, aprobado viendo la pantalla |
| 16.4 | Eliminar | La interfaz dice «Eliminar»; el movimiento se anula y se audita. Sin «Deshacer» posterior |
| 16.5 | Inicio y Nosotros sin pareja | Inicio en Yo sin los bloques compartidos; en Nosotros, «todavía no disponible» |
| 16.6 | Cuenta y Acceso `[P]` | Anatomía aprobada; P0-1 construye todo menos Mi pareja |
| 16.7 | Persistencia del tema `[P][V]` | Aprobada: `profiles` y una cookie; el `[V]` se ejecuta antes de cerrar el plan |
| 16.8 | «Calendario» | Flechas de mes en Actividad, sin vista de cuadrícula |
| 16.9 | Registro | Solo los correos de los fundadores hasta MVP-1, validados por la base de datos; aviso de versión privada de prueba, sin texto legal inventado |
| 16.10 | Supabase | Plan Free en la cuenta de la segunda fundadora, región São Paulo, con el correo de Supabase hasta antes de MVP-1 |
| 16.11 | Recuperación | Antes del primer dato real, copia completa cifrada fuera de Supabase y restauración de prueba; después, copia semanal manual |
| 16.12 | Exportar | En P0-1, JSON y CSV de los movimientos privados propios |
| 16.13 | Fecha futura | Se permite; Actividad deja llegar a cualquier mes futuro con movimientos |
| 16.14 | Tipo al editar | No se cambia de gasto a ingreso ni al revés |
| 16.15 | Edición doble | La segunda edición con versión antigua falla y lo explica; nada se pierde en silencio |
| 16.16 | Enumeración por la API de Auth | Riesgo aceptado hasta MVP-1; las pantallas no enumeran. Decidida por el primer fundador el 4 de noviembre de 2026, tras el preflight del plan de P0-1: la API de Auth de Supabase, llamada directamente, revela si un correo está en la lista permitida (403) y si ya tiene cuenta (422). Se suma a los pendientes de lanzamiento |
| 16.17 | Creación del perfil | En el primer acceso verificado, con el nombre visible de A2 guardado hasta entonces en los metadatos de la cuenta. Decidida por el primer fundador el 4 de noviembre de 2026 en la revisión del PR del plan de P0-1 (spec 002, Q16 y FR-029) |
| 16.18 | Orden de los PR C y D | Orden de los PR C y D intercambiado: C = Inicio, Actividad y Exportar; D = Anotar, editar y eliminar, más las verificaciones heredadas; mismo alcance. Decidida por el primer fundador el 4 de noviembre de 2026 en la revisión del PR de tasks de la 002: E5 necesita Inicio y Actividad para actualizar el total y la fila |

La 16.16 salió del preflight del plan de P0-1 y la 16.17 de su revisión; la segunda fundadora las confirma con el merge del PR del plan. La 16.18 salió de la revisión del PR de tasks y la confirma con el merge de ese PR.

**Pendientes de lanzamiento que añade esta decisión:** términos legales definitivos, servidor de correo propio, apertura del registro y cerrar la enumeración por la API de Auth (16.16). Se suman al bloqueo legal de §15.6.1.

> **Enmienda del 17 de noviembre de 2026** (decisión 24.8, Q8 de la especificación 005). Estos pendientes, y el correo propio que la 16.10 situaba «antes de MVP-1», aplican al **lanzamiento público**, no a MVP-1. El correo propio y el acceso con otros proveedores ya se habían llevado al final del producto (decisión de los fundadores del 5 de noviembre de 2026). En MVP-1 siguen el correo de Supabase, el registro limitado a los correos de los fundadores (16.9) y el riesgo aceptado de la 16.16.

#### Decisión 17: sin Docker en los equipos de desarrollo

Tomada por el primer fundador el 4 de noviembre de 2026, al empezar el plan de P0-1: Docker Desktop vuelve lento su equipo. La segunda fundadora la confirma con el merge de su PR.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 17 | Dónde corre Supabase en desarrollo | **Sin Docker en los equipos.** Las pruebas que necesitan Supabase corren solo en CI; la app se usa en desarrollo contra un segundo proyecto Free, `juntia-dev` | Enmienda ADR-011 §9 y `docs/TESTING.md`. `verify` local ejecuta lint, typecheck, dominio y componentes, y declara las capas de base de datos «solo en CI». `juntia-dev` vive en la cuenta de la segunda fundadora, sin datos reales y sin claves de producción. Los jobs de base de datos corren en todo PR de código, sin filtro de rutas. Las migraciones se aplican a `juntia-dev` con el destino explícito en la sintaxis de la CLI fijada (ADR-011 §9.5). La copia de la decisión 16 (16.11) usa `pg_dump`, y su prueba de restauración tiene dos partes: el procedimiento, en un runner efímero de CI con datos de prueba, y la copia real, restaurada en un PostgreSQL normal en el equipo de un fundador (elegido por el primer fundador frente a aceptar una garantía reducida). La copia real nunca pasa por CI |

#### Decisión 18: iterar las pruebas de base de datos contra `juntia-dev`

Tomada por el primer fundador el 6 de noviembre de 2026: en seis días de noviembre el CI consumió 711 de los 2.000 minutos mensuales de GitHub Free, casi todo en iteraciones de agentes sobre las capas que solo podían correr en CI (decisión 17). La segunda fundadora la confirma con el merge de su PR.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 18 | Dónde iteran los agentes las capas de base de datos | **Contra `juntia-dev`, desde el equipo de un fundador.** `juntia-dev` pasa a ser un entorno de pruebas desechable: los agentes aplican migraciones, lo reinician y ejecutan pgTAP, integración de servidor y E2E contra él mientras desarrollan. El CI se reserva para los puntos de control que pide el `tasks.md` del slice y para el gate final | Enmienda ADR-011 §9 (§9.5 y §9.9) y `docs/TESTING.md`. **El gate no cambia:** un PR solo está verificado con `verify` más los jobs de CI en verde sobre el mismo commit, con el Supabase limpio del runner, y la evidencia de las `[V]` sale de CI, no de `juntia-dev` (ADR-011 §9.8). Condiciones: la clave secreta de `juntia-dev` vive solo en un `.env.test` local ignorado por git, nunca en el repositorio, en el chat ni en un camino de petición de la app; ninguna clave de producción se usa en pruebas; antes de cada escritura un guardia comprueba que el destino es `itfrhnadovezpahikuol`; un solo agente usa `juntia-dev` a la vez; producción conserva la confirmación del fundador antes de cada paso de escritura. Los correos reales (límite de 2 por hora) y el ensayo de restauración siguen solo en CI. Las cuentas que los fundadores usen a mano en `juntia-dev` pueden borrarse al reiniciarlo. Si `juntia-dev` deja de bastar, la alternativa sigue siendo Docker con límite de memoria (ADR-011 §9, «Consecuencias») |

#### Decisión 19: verificaciones de dispositivo y copia antes de usar producción

Tomada por los dos fundadores el 6 de noviembre de 2026, durante el PR D de la especificación 002 (aceptación de P0-1); la comunicó Alejandro en nombre de los dos. Ajusta, para P0-1, la tabla «Lo que hereda P0-1» de la decisión 12 y el momento de la copia de la 16.11. La segunda fundadora la confirma con el merge del PR D.

| # | Decisión | Elección | Consecuencia |
| --- | --- | --- | --- |
| 19.1 | Verificaciones en iPhone de P0-1: teclado nativo con la hoja de Anotar, US-12 en el teléfono, contraste (001-T073) y VoiceOver con el Anotar real (001-T075) | **Aplazadas, con el riesgo aceptado.** Pasan a ser **criterio de aceptación obligatorio antes del lanzamiento de MVP-1**, con dueños los fundadores | Es la regla de ADR-011 §8 para verificaciones aplazadas: cada una con dueño y momento, y ninguna se presenta como superada; queda «aplazada por decisión 19» hasta tener salida real. Ninguna es de seguridad, autorización, aislamiento ni atomicidad. P0-1 se acepta sin ellas; MVP-1 no se lanza sin ellas |
| 19.2 | Verificaciones que necesitan un Android o un Mac: sombras táctiles (001-T074), TalkBack (001-T075), CLS en un iPhone real y respaldo tipográfico de Onest en Android | **Excepción formal aprobada por los dos fundadores**, con los cinco datos de la decisión 12 | Estado «EXCEPCIÓN APROBADA», nunca «verificado». Se revalidan antes del lanzamiento de MVP-1, en cuanto haya un Android o un Mac |
| 19.4 | CLS = 0 fuera de Chromium, en Firefox y WebKit (decisión 12, «sin excepción posible»; T093 de la 002) | **Aplazada, con el riesgo aceptado**, como la 19.1: criterio obligatorio antes del lanzamiento de MVP-1, con el gestor de dueño | El arnés R2 mide con la API Layout Instability y el screencast de CDP, que solo existen en Chromium; medirlo en Firefox y WebKit necesita un método nuevo, y sin sesión solo cubriría `/entrar` y la 404. Las rutas con sesión dependerán de `juntia-dev` (decisión 18) o de otro método que se apruebe. No es un control de aislamiento |
| 19.3 | Primera copia real y su restauración (16.11; SC-010 de la 002) | **Cambia el momento, no se elimina:** antes del **primer movimiento real en producción**, no antes del merge del PR D | Producción todavía no tiene datos reales y una copia ahora no protege nada. La hace un fundador con el gestor; ningún agente ve la contraseña de producción. Sin la salida de la copia y la restauración, no se anota ningún dato real |
| 19.5 | Presupuesto del job `e2e` | **Sube de < 360 s a < 480 s.** **Desde el 10 de noviembre de 2026, < 660 s** (decisión de los fundadores, al final de la decisión 21). El tope duro del job pasa a 12 minutos (decisión de los fundadores del 10 de noviembre de 2026, junto con el presupuesto de 660 s), para que el presupuesto avise antes de que GitHub cancele el job. El job no se parte, para no gastar más minutos de CI | Medido en 421–445 s en los PR C y D de la 002: la spec E2E 2 y más de 64 auditorías de axe con sesión, cada una con su cuenta sembrada. Enmienda ADR-011 §4 y `docs/TESTING.md` §9 solo para ese job; el resto de los jobs sigue con < 6 min. Hasta el hito de §9 el presupuesto avisa y no bloquea |

**Lo que no cambia.** Ningún umbral se mueve. Los controles de aislamiento heredados de la decisión 12 no se aplazan: las tres partes de 001-T072 tienen salida real (6 de noviembre de 2026). El orden de la tabla sigue el de las verificaciones; 19.4 y 19.5 se tomaron el mismo día, después de las tres primeras.

> **Enmienda de la 19.2 del 17 de noviembre de 2026** (decisión 24.6, Q6 de la especificación 005, opciones (a) y (c)). Las verificaciones que necesitan un **Android** —sombras táctiles (001-T074, 002-T090), TalkBack (001-T075, 002-T092), el respaldo tipográfico de Onest (002-T095) y el teclado nativo con teclados de terceros (parte de Android de 002-T086), más los **springs a 55 fps** de `docs/design/MOTION_SYSTEM.md`, que se añaden a la excepción— **se prorrogan más allá de MVP-1** como excepción formal. Su revalidación pasa a ser condición para **abrir la app a un tercero**, no para declarar MVP-1. El **CLS en un iPhone real** (002-T094) **sale de la excepción**: se ejecuta antes de MVP-1 con el inspector de Safari en un Mac prestado. El estado sigue siendo «EXCEPCIÓN APROBADA», nunca «verificado», con los cinco datos de la decisión 12, y la tabla «Lo que hereda P0-1» de la decisión 12 se lee con esta enmienda.
>
> **Enmienda de la 19.1 y la 19.2 del 29 de noviembre de 2026** (decisión 31). Las verificaciones de la 19.1 ya no son todas condición de declarar MVP-1, que pasa a ser una aceptación técnica para uso privado (31.6). El teclado nativo se comprueba en breve en V3 (nivel A, 31.2) y completo en la validación por uso real (nivel B), igual que US-12 en el teléfono (31.3). El contraste y VoiceOver pasan al gate de apertura al público (nivel C, 31.4). De la 19.2, el CLS en un iPhone real con el Mac también pasa al nivel C, y las verificaciones de Android siguen siendo condición de abrir la app a un tercero, ahora dentro del nivel C. Ninguna se da por superada.
>
> **Enmienda de la 19.5 del 17 de noviembre de 2026** (decisión 24.14). El job `e2e` **sí se parte**: el axe con sesión sale a un job propio, `a11y-session`, que corre en paralelo con su propio Supabase y su propio build (PR #83, mergeado el 17 de noviembre). Cada uno de los dos jobs conserva el presupuesto de **< 660 s** (bloquea) y el tope duro de **12 min**. Se partió en vez de subir el presupuesto: el gate del PR #82 midió 609 s de 660 y P0-4 añade pruebas. La frase «el job no se parte, para no gastar más minutos de CI» queda sin efecto; el arranque de Supabase se paga dos veces, costo aceptado. Desde el 18 de noviembre de 2026 los minutos de Actions dejan de ser una restricción mientras el repositorio siga público (decisión 25.1).

#### Decisión 20: alcance de P0-2

Los dos fundadores la tomaron el 6 de noviembre de 2026 sobre las 18 preguntas abiertas de la especificación 003 (`specs/003-pareja-y-balances/spec.md`). Aceptaron todas las recomendaciones tal como estaban propuestas. Alejandro la comunicó al gestor en nombre de los dos, y la segunda fundadora la confirma con el merge del PR de la especificación (#47). La spec 003 la aplica en su sección «Clarifications».

| # | Tema | Elección |
| --- | --- | --- |
| 20.1 | Forma | Una especificación, la 003, con cuatro PR de implementación: A, base de datos, seguridad y dinero; B, Mi pareja e invitaciones; C, gastos compartidos y Mover a Pareja; D, Balance, liquidaciones, S1 y S4 |
| 20.2 | SharedBalance `[P]` | Aprobado en su forma; la aprobación final en pantalla es la revisión visual del PR D |
| 20.3 | ChangePreview `[P]` | Aprobado en su forma, solo en Mover a Pareja (ADR-001 ya lo describía) |
| 20.4 | Anotar compartido E1–E5 `[P]` | Aprobado en su forma: contexto, pagó, participan, reparto y «Faltan $X». Completa la 16.2 |
| 20.5 | Reparto al abrir Anotar en Nosotros | Lo último que usó esa persona, siempre visible; la primera vez, «Pagó: yo» y 50/50 visibles. No es una preferencia configurable. **Enmienda del 12 de noviembre de 2026** (decisión 23.3): el **pagador** por defecto es siempre **quien anota**; el **reparto** se sigue recordando. **Enmienda del 15 de diciembre de 2026** (fundadores, literal: «50/50, quien anota»; PR #207, B1): un gasto **nuevo** en Nosotros abre **siempre** en «Pagó: quien anota» y **50/50** con los dos participantes, visibles en el resumen fijo antes de Guardar. **Ya no se recuerda el último reparto** de esa persona. Editar un gasto conserva su pagador y su reparto. *Constancia:* hasta el 15 de diciembre de 2026 decía «Lo último que usó esa persona» y, desde la enmienda del 12 de noviembre, que el reparto se seguía recordando |
| 20.6 | Pagador | Cualquier integrante activo, también el que no anota; la autoría queda visible |
| 20.7 | Participantes | Al menos uno; quien paga no tiene por qué participar, y una parte de 0 equivale a no participar |
| 20.8 | Granularidad del reparto | Pesos enteros, desempate estable por orden de ingreso a la pareja y porcentajes enteros. **Nota de implementación de ADR-002** (`docs/adr/ADR-002-dinero-y-repartos.md`) |
| 20.9 | Saldo | Acumulado desde que existe la pareja; el desglose se filtra por mes |
| 20.10 | Liquidación | La registra cualquiera de los dos, declarativa y sin confirmación, de deudor a acreedor y por un importe que no supere el saldo pendiente; con fecha de hoy o pasada, nunca futura |
| 20.11 | Liquidación registrada por error | Se anula con auditoría, nunca se edita ni se borra; «Deshacer» de 6 s. **Enmienda de ADR-007** («liquidaciones inmutables»), en `docs/adr/ADR-007-correcciones.md` |
| 20.12 | Editar y eliminar un gasto compartido | Cualquiera de los dos, con control de versión; no cambia el contexto; el otro ve «Editado por X · fecha» |
| 20.13 | Nacimiento de la pareja | Al crear la invitación. Quien es propietaria de una pareja de un solo integrante no acepta otra invitación hasta anular la suya |
| 20.14 | Invitación y lista permitida | Al crear la invitación no se comprueba el correo contra la lista (no se enumera) |
| 20.15 | Deshacer de Mover a Pareja | 6 s. Lo bloquea cualquier edición, anulación o liquidación posterior. El importe no cambia al mover, y deshacer restaura el gasto como un registro nuevo |
| 20.16 | Tiempo real | No en P0-2: los datos se actualizan al navegar, al volver a la pestaña y tras cada escritura propia |
| 20.17 | Hito de los presupuestos de CI | Bloquean al cierre de P0-2, como dice `docs/TESTING.md`, con tres specs E2E, los balances y `gasto_consumo`; el resto de DEC-G04 llega con P0-3 |
| 20.18 | Ejemplo de Mover a Pareja | Escenario hipotético que se prueba por diferencias; el dataset dorado de P0-1 no cambia |

Además, el comp 02·5 E5, que muestra una fila privada en Nosotros, se resuelve a favor de la regla de privacidad (§5.5): esa fila no se construye.

#### Decisión 21: accesibilidad en dos niveles de CI

Los dos fundadores la tomaron el 7 de noviembre de 2026, después del PR C de la 003, cuyo job `e2e` tardó **524 s** frente al tope de 480 s de la decisión 19.5. De esos 524 s, 280 s eran el barrido de accesibilidad con sesión. Alejandro la comunicó al gestor en nombre de los dos («Punto medio»).

| # | Tema | Elección |
| --- | --- | --- |
| 21.1 | axe en cada PR de código | **Nivel ligero:** cada pantalla y cada estado registrado se audita **una vez**, a 390 px, en los dos temas, sin sesión en el job `app` y con sesión en el job `e2e`. Sigue siendo bloqueante: una violación seria o crítica rompe el PR |
| 21.2 | Barrido completo | Los siete anchos (360, 390, 430, 768, 1024, 1280 y 1440), el texto al 200 %, el recorrido completo con teclado y los objetivos táctiles de 44 px salen del PR y corren **a mano** con «Run workflow»: al cerrar cada etapa (fin de P0-2, fin de P0-3, antes de MVP-1) y en todo PR que cambie el diseño de una pantalla existente o añada una nueva. Lo lanza el gestor; sus fallos bloquean el cierre de la etapa |
| 21.3 | Lo que no cambia | WCAG AA sigue siendo obligatorio; los criterios de aceptación (FR-054, SC-001, FR-068 y equivalentes) se cumplen igual, solo cambia **cuándo** se comprueban. El gate visual humano no cambia |
| 21.4 | Presupuesto | Con el nivel ligero, el job `e2e` vuelve por debajo de los 480 s de la 19.5, que sigue vigente y pasa a bloquear desde el PR D de la 003 (20.17). **Desde el 10 de noviembre de 2026, < 660 s** (decisión de los fundadores, abajo). **Desde el 17 de noviembre de 2026**, el axe con sesión corre en su propio job, `a11y-session`, en paralelo con `e2e`, cada uno con < 660 s y 12 min de tope (decisión 24.14) |

Enmienda `docs/TESTING.md` §3 («Qué rutas pasa axe en un PR») y la tabla de presupuestos. El cambio del workflow y de los archivos `*.a11y.ts` va en el primer PR de código posterior (el PR D de la 003).

> **Decisión de los fundadores del 10 de noviembre de 2026:** el tope del job `e2e` sube de 480 s a 660 s. Medición del gate del PR #67 (run 42849936048): 517 s con las specs 1, 2, 3 y 5 (Supabase 139 s, build 89 s, E2E 69 s, axe con sesión 194 s); la mitigación (a) no fue segura (medición del PR A) y la (b) no basta, porque la mayor parte es preparación fija; se aplicó la (c) de `specs/004-presupuestos-y-metas/contracts/ci.md`. Enmienda las decisiones 19.5 y 21.4, `docs/TESTING.md` §9 y `scripts/ci.mjs`.

> **Decisión de los fundadores del 11 de noviembre de 2026:** el nivel ligero de accesibilidad de cada PR corre por área, con el mismo criterio del selector de specs E2E (lo compartido o desconocido, todo); el barrido completo `@sweep` sigue corriendo entero al cerrar cada etapa y en los PR con pantallas nuevas. Lo aplica `scripts/a11y-select.mjs` en el paso de axe del job `e2e`; el mapa está en `specs/004-presupuestos-y-metas/contracts/ci.md` («Selector de accesibilidad por área») y en `docs/TESTING.md` §3. Decisiones del gestor del mismo día: `routes.a11y.ts` se parte por el área de cada ruta del registro (`A11Y_ROUTE_AREAS`; el núcleo solo corre con lo compartido o un cambio del núcleo; sin la variable, todo el registro), y `src/lib/copy/es.ts` es neutro, como en E2E, salvo que el PR no toque ningún área: entonces corre todo. Riesgo aceptado: un cambio de copy que afecte nombres accesibles de otra área no se detecta en el gate; lo cubren la revisión y el barrido completo al cerrar cada etapa. Enmienda la decisión 21.1 solo en qué casos del nivel ligero corren en un PR; el job `app` (estados sin sesión) no cambia.

> **Decisión de los fundadores del 17 de noviembre de 2026** (decisión 24.14): los estados con sesión de la 21.1 y el barrido completo de la 21.2 se ejecutan en el job **`a11y-session`**, ya no en `e2e`. El selector por área y el control de ancho de `routes.a11y.ts` van con ellos. El mismo día, los fundadores añadieron a la pasada de cada estado la **comprobación de ancho** (el documento nunca es más ancho que el viewport) y, por debajo de 768 px, que ningún campo de texto baja de 16 px (decisión 23.6).

#### Decisión 22: alcance de P0-3

Los dos fundadores la tomaron el 7 de noviembre de 2026 sobre las 19 preguntas abiertas de la especificación 004 (`specs/004-presupuestos-y-metas/spec.md`). Aceptaron todas las recomendaciones tal como estaban propuestas («Aceptamos»). Alejandro la comunicó al gestor en nombre de los dos, y la segunda fundadora la confirma con el merge del PR de la especificación (#63). La spec 004 la aplica en su sección «Clarifications».

| # | Tema | Elección |
| --- | --- | --- |
| 22.1 | Forma | Una especificación, la 004, con cinco PR de implementación: A, base de datos, seguridad y dominio; B, Plan y presupuestos (nace la spec E2E 5); C, metas, aportes, retiros y S5 (nace la spec E2E 4); D, gasto con meta y confirmaciones (amplía la spec 4 con dos sesiones); E, Análisis, PlanningNote, exportación y cierre (amplía la spec 5). B y C pueden ir en paralelo después de A |
| 22.2 | GoalStack `[P]` | Aprobado en su forma: pila en móvil y abanico desde lg, con «Ver todas» siempre visible. Si falla el rendimiento del abanico con 6 metas en gama media, se cae a la lista y vuelve a los fundadores. Aprobación final en pantalla en el PR C. **Criterio de «falla»** (decisión 25.4, D3): menos de 55 fps, es decir, menos del 95 % de los fotogramas en ≤ 18,2 ms o alguno de más de 50 ms, con CPU 4×. **Excepción para MVP-1** (18 de noviembre de 2026, decisión 25.4): el primer deslizamiento a 390 no cumple por un único fotograma de unos 85 ms; la pila no cae a la lista y se revisa con la precarga de F02 |
| 22.3 | FundingLedger, ConfirmationBadge `[P]` y ChangePreview en B3 | Aprobados en su forma; «NO SE REGISTRÓ» solo con un rechazo confirmado. Aprobación final en pantalla en el PR D |
| 22.4 | PlanningNote `[P]` | Aprobada en su forma, solo en Análisis. Aprobación final en pantalla en el PR E |
| 22.5 | Análisis (S3) | Ruta hija de Plan, con acceso desde Plan y desde «En qué se fue» de Inicio; sin destino de navegación nuevo |
| 22.6 | Fotos de las metas | **Fuera de P0-3**: se usa el fallback aprobado de GoalCard. La subida de fotos necesitará un ADR propio (**ADR-014**, Storage privado de fotos de metas) antes de P0-4. **Enmienda del 17 de noviembre de 2026** (decisión 24.13): las metas **no tienen foto en MVP-1**; el fallback aprobado (`[A]`) se queda y **ADR-014 pasa a MVP-2** |
| 22.7 | Vigencia del presupuesto | Rige cada mes hasta que se edita o se desactiva; una edición rige desde el mes en que se hace y los meses anteriores conservan su límite. **Nota de implementación de ADR-004** (`docs/adr/ADR-004-presupuestos.md`) |
| 22.8 | Alcance del presupuesto | Solo por categoría de gasto (las nueve, incluida «Otra»), nunca «Ingresos»; sin total del mes |
| 22.9 | Ritmo y proyecciones | Solo aritmética descriptiva, sin extrapolar; sin «próximo aporte planeado» |
| 22.10 | Comparación con el mes anterior | Solo si el mes anterior tiene gastos en ese contexto; hasta dos categorías con mayor aumento, nunca un gasto concreto ni una causa |
| 22.11 | Metas en Yo y en Nosotros | Nosotros, solo compartidas; Yo, las personales y aparte las compartidas con «Tus aportes», sin un total que las sume. **Enmienda del 12 de noviembre de 2026** (decisión 23.4): lo disponible de cada persona se rotula **«Tu disponible»**, en Metas · Yo y en la meta inmersiva |
| 22.12 | Fecha y modo de aportes y retiros | Fecha de hoy o pasada, nunca futura; «Apartado en Juntia» por defecto, con transferencia declarada opcional |
| 22.13 | Corregir un aporte | Se anula con auditoría («Deshacer» de 6 s y «Anular aporte» mientras los fondos sigan disponibles), nunca se edita ni se borra; el retiro queda para reasignaciones reales. **Nota de ADR-010** (`docs/adr/ADR-010-metas.md`) |
| 22.14 | Retiro de aportes ajenos | No en P0: solo aportes propios |
| 22.15 | Editar, lograr y archivar una meta | Edita cualquiera de los dos con versión y auditoría; «Dar por lograda» es manual; archivar exige saldo 0 y ninguna solicitud pendiente; nada con historia se borra |
| 22.16 | Alcance del gasto con meta | Una meta por gasto, elegida al anotar; uso ≤ gasto; propuesta de fondos proporcional a lo disponible, editable. **Enmienda del 11 de noviembre de 2026** (decisión 23.2, F20 y F77-3): con reparto, la propuesta es **la parte de cada uno en el reparto del gasto**, en pesos enteros con mayor residuo; sin reparto, lo proporcional a lo disponible redondeado a mil. Nunca por encima de lo disponible de nadie, y sigue siendo editable |
| 22.17 | Editar o anular un gasto con meta | «Quitar el uso de la meta» como operación propia; anular el gasto quita el uso en la misma operación; no se baja el monto por debajo de lo usado. **Nota de ADR-010** |
| 22.18 | Mes de `gasto_financiado_con_meta` | El mes del gasto (`transaction_date`), también para lo aprobado después |
| 22.19 | Dataset dorado de P0-3 | Aprobadas las filas que define la spec 004; los casos de noviembre son escenarios hipotéticos que se prueban por diferencias, como la 20.18 |

Además, tres lecturas del paquete de diseño se resuelven a favor del documento superior, sin pregunta: el selector «¿Quién aporta?» de 04·3 no se construye (DEC-G06: aporta quien registra), el «Aporte a Boda» de 04·7 es a Japón (dataset dorado) y el texto «el dinero sigue en la cuenta de Sara» se sustituye por el del handoff, «sigue donde lo tengan».

#### Decisión 23: ajustes de P0-3 tras la auditoría y la salida simulada

Los dos fundadores las tomaron entre el 11 y el 17 de noviembre de 2026, durante la auditoría de Impeccable de toda la app (PR #76), la simulación de la guía de salida interna de P0-3 (004-T084, `docs/audits/2026-11-t084/`) y la revisión de los PR #77 a #82. Alejandro las comunicó al gestor en nombre de los dos. Ya están en el código y en producción; esta sección es su registro, escrito en el PR documental de cierre de P0-3 (004-T085), y enmienda las filas que se citan.

| # | Tema | Elección | Dónde |
| --- | --- | --- | --- |
| 23.1 | Texto ampliado al 200 % (F13, 11 nov) | Todos los tamaños de texto en `rem`, para que el texto crezca con la preferencia del sistema. Excepción aceptada por el gestor (F79-3): los suelos de `--money-*-fit` siguen en px | PR #79 (12 nov); `docs/design/DESIGN_SYSTEM.md` §1.4; §15.9 |
| 23.2 | Propuesta de fondos del gasto con meta (F20, 11 nov; F77-3) | Con reparto, cada aportante empieza en **su parte del reparto del gasto**, en pesos enteros con mayor residuo y el mismo criterio en los tres modos de reparto; sin reparto, lo proporcional a lo disponible redondeado a mil; nunca por encima de lo disponible de nadie; editable | PR #77; enmienda la 22.16; spec 004, Q16 y FR-051 |
| 23.3 | Pagador por defecto (12 nov, punto 6b de la salida simulada) | El pagador de un gasto compartido nuevo es **quien anota**. ~~El reparto se sigue recordando, como dice la 20.5~~: **enmendado el 15 de diciembre de 2026** (fundadores, literal: «50/50, quien anota»; PR #207): el reparto de un gasto nuevo es siempre 50/50 y no se recuerda (ver la 20.5). *Constancia:* hasta el 15 de diciembre de 2026 decía «El reparto se sigue recordando, como dice la 20.5» | PR #80; enmienda la 20.5; spec 003, Q5, US-2 y FR-021; enmienda del 15 dic 2026 en el PR #207 |
| 23.4 | Textos de metas (12 nov, punto 8; F06) | Lo disponible de cada persona se rotula **«Tu disponible»** (Metas · Yo y meta inmersiva); «Tus aportes» se queda, a propósito, desde el 19 de noviembre de 2026 solo en los mensajes de error y en las notas de rechazo de la solicitud (`rejectNote` y `rejected` en `src/lib/copy/es.ts`): ese día los fundadores aprobaron que B5 diga «Tu disponible en {meta}: $X → $Y» («Sí, apruebo»; PR #91). El retiro se rotula **«Retiro de la meta»**, con su motivo en Actividad, sin «· reasignación». Las filas de uso de una meta ya **no** dicen «no es un gasto nuevo». El concepto no cambia: un retiro es una reasignación de fondos propios, nunca un ingreso | PR #77 y #80; enmienda la 22.11; `docs/GLOSSARY.md`; `docs/design/BRAND_FOUNDATION.md` §4; spec 004 |
| 23.5 | Diálogos de escritorio (12 nov) | Desde 768 px, `Modal` y `BottomSheet` adaptativa van **anclados arriba** (`max(48px, 8dvh)` más el inset seguro), centrados en horizontal, y crecen o se acortan por abajo. Las **confirmaciones siguen centradas** | PR #81 (17 nov); `docs/audits/2026-11-dialogs/README.md`; `docs/design/COMPONENT_SPECIFICATIONS.md` §Modal y §BottomSheet; `RESPONSIVE_SPECIFICATIONS.md` |
| 23.6 | Campos de texto y ancho (17 nov) | Por debajo de md o con puntero táctil, todo campo de texto calcula **al menos 16 px** (1 rem), porque Safari de iPhone amplía la página al enfocar un campo más pequeño y la deja así. AmountInput conserva su `clamp` y el escritorio con ratón no cambia. Además, la pasada de accesibilidad comprueba en **cada pantalla y estado** que el documento no es más ancho que el viewport y, por debajo de 768 px, que ningún campo baja de 16 px. Motivo: el desborde de Actividad del 11 de noviembre (585 px a 390) llegó a producción sin que ningún gate lo detectara | PR #82 (17 nov); `docs/design/DESIGN_SYSTEM.md` §1.4; `docs/TESTING.md` §3 |

**Lo que no cambia.** Las reglas de dinero (DEC-G01 a DEC-G06, §15.5) y la 22.13 (un retiro es una reasignación real, distinta de anular un aporte). La copy «Tu disponible · aportaste» de la meta inmersiva sigue pendiente de aprobación en pantalla en la revisión de S5 de P0-4 (24.11).

#### Decisión 24: alcance de P0-4

Los dos fundadores la tomaron el 17 de noviembre de 2026 sobre las doce preguntas de la especificación 005 (`specs/005-gate-mvp-1/spec.md`, «Clarifications»). Aceptaron todas las recomendaciones tal como estaban propuestas («Sí, las 12»). Alejandro la comunicó al gestor en nombre de los dos, y la segunda fundadora la confirmó con el merge del PR de la especificación (#84). Las 24.13 y 24.14 las tomaron el mismo día, antes de la especificación, y la especificación las aplica.

| # | Tema | Elección |
| --- | --- | --- |
| 24.1 | Forma | Tres PR: A, pruebas y arneses; B, correcciones; C, evidencia y cierre (solo documentos) |
| 24.2 | Issue #53 (fila optimista doble) | Se difiere a **MVP-2** como límite conocido, sin ADR en P0-4; vuelve a los fundadores si la doble fila molesta en el uso diario |
| 24.3 | Humo del candidato | Sin spec E2E nueva: las cinco specs sobre el commit candidato, en Chromium y una vez en WebKit, más la checklist de humo de los fundadores en producción. El **nivel 2 nocturno** de ADR-011 §5, que nunca se implementó, se difiere a **MVP-2** |
| 24.4 | F02 (S1 y S5 ocultas por la latencia) | Se mide primero en producción con iPhone; se corrige en el PR B si la mediana supera 1 s o si un fundador lo juzga un defecto. **Remisión** (decisión 31, precisiones de los fundadores del 29 y 30 de noviembre de 2026): la medición pasa a la validación por uso real (nivel B), con el mismo umbral de 1 s; una corrección no crítica se hace fuera del periodo congelado (25.5) |
| 24.5 | Core Web Vitals | Solo laboratorio en MVP-1, con LCP y la tabla de lo «no medible en p75 real»; la medición de campo (RUM) pasa a MVP-2 |
| 24.6 | Dispositivos | El CLS en iPhone, con un Mac prestado, antes de MVP-1; las verificaciones de Android, incluidos los springs a 55 fps, se prorrogan más allá de MVP-1. Enmienda la 19.2 (nota en la decisión 19). **Enmienda del 29 de noviembre de 2026** (decisión 31.4): el CLS en iPhone con el Mac ya no se hace antes de declarar MVP-1, sino en el gate de apertura al público (nivel C), junto con Android |
| 24.7 | CLS fuera de Chromium | Comparador por fotogramas en WebKit y Firefox; si no es fiable, vuelve a los fundadores con «solo WebKit». La 19.4 no se enmienda |
| 24.8 | Eliminación de cuenta y pendientes de lanzamiento | Al **lanzamiento público**; en MVP-1, un procedimiento manual ensayado en `juntia-dev`. Enmienda §15.6.1 y la decisión 16 (notas allí) |
| 24.9 | Copias | Semanal, más una antes de cada migración de producción, más una restauración real con el esquema de P0-3 antes de declarar MVP-1; pérdida máxima aceptada, 7 días. **Enmienda del 1 de diciembre de 2026** (decisión 31, precisión del 1 de diciembre de 2026): la restauración real ya no es condición de declarar, sino del **uso con datos reales**: se hace antes de que los fundadores metan datos reales en producción. La pérdida máxima y la regla de copias no cambian |
| 24.10 | Aprobación de MVP-1 | El escenario de pareja de §4 en móvil y escritorio, más 7 días consecutivos de uso diario real y notas separadas en cuatro ejes. **Enmienda del 25 de noviembre de 2026** (decisión 30): se separan dos hitos. La **aceptación técnica**, que es «declarar MVP-1», conserva el escenario de §4 (con la sustitución de la sesión guiada que decide la 30.7) y todas las demás verificaciones. Los **7 días de uso diario real** y las notas en cuatro ejes pasan a la **validación por uso real**, que se conserva pero se aplaza (30.5 y 30.6). **Enmienda del 29 de noviembre de 2026** (decisión 31): las verificaciones se reparten en tres niveles; la aceptación técnica conserva las del nivel A, y las de dispositivo y la matriz visual final de S1–S5 pasan a los niveles B y C |
| 24.11 | Defectos de diseño que entran | El residuo de F13 al 200 %, la pérdida del monto al cruzar 768 px y el marco de foco si incumple el handoff. «Descartar» y el cierre con View Transition, a MVP-2. «Tu disponible · aportaste» se aprueba en la revisión de S5 |
| 24.12 | Tabla de idempotencia | Sin purga en MVP-1; se mide su tamaño y se revisa en MVP-2 |
| 24.13 | Fotos de las metas | **Fuera de MVP-1.** Se queda el fallback aprobado de GoalCard (`[A]`) y **ADR-014** (Storage privado de fotos de metas) pasa a **MVP-2**. Enmienda la 22.6 y §15.6.2 punto 2; los `[V]` de scrim, luminancia y casos de foto del paquete de diseño no aplican a MVP-1 |
| 24.14 | Job `e2e` del CI | Se parte en dos jobs paralelos, `e2e` y `a11y-session` (axe con sesión), cada uno con < 660 s y 12 min de tope, en vez de subir el presupuesto. Además existe el job `release`, solo a mano, que no es del gate (spec 005). PR #83, mergeado el 17 de noviembre. Enmienda las 19.5 y 21.4, ADR-011 §4 y `docs/TESTING.md` §9 |

#### Decisión 25: plan de P0-4 y registros del 18 de noviembre de 2026

| # | Tema | Elección |
| --- | --- | --- |
| 25.1 | Repositorio público | **`flashwp3-ctrl/juntia` es público desde el 18 de noviembre de 2026**, por decisión de los fundadores. **Motivo:** se agotaron los 2.000 minutos mensuales de GitHub Actions que la cuenta Free tiene para un repositorio privado (como referencia, solo el punto de control del laboratorio del PR A de la 005, run 44349192421, facturó 176 minutos). **Consecuencia:** mientras el repositorio siga público, los minutos de Actions **dejan de ser una restricción**. Todo lo que entra en el repositorio pasa a ser público: siguen valiendo, sin cambio, las reglas que ya impedían guardar en él datos reales, claves o secretos (`AGENTS.md` 6 y 15a; decisión 18). **Las reglas de `AGENTS.md` 15a se mantienen tal cual** (decisión de los fundadores del 18 de noviembre de 2026): iterar en borrador, un solo push por revisión y no lanzar CI en PRs de documentos siguen siendo buena práctica, porque hay menos ruido y un gate por cada versión revisada, y vuelven a importar si el repositorio pasa a privado. `AGENTS.md` no cambia. La protección de `main`, «no por ahora» (nota de la decisión 13) |
| 25.2 | D1 · PR A antes de aceptar P0-3 | El plan de la 005 (D1, opción a, 18 nov) decía que el PR A se itera en borrador y **no se mergea** hasta que 004-T084 y 004-T085 estén cerrados. **Los fundadores mergearon el PR A (#87) el 18 de noviembre de 2026, antes de lo que decía D1**, por decisión propia (gate verde en `42e2575`). El PR A no cambia la app: añade pruebas, arneses, el job `release` y el script del borrado manual. El resto de D1 no cambia: el PR B, el PR C y el candidato esperan a P0-3 aceptada (FR-001 de la 005) |
| 25.3 | D2 · Borrado manual de cuenta | Sin pareja activa, se borra todo lo de la persona; con pareja activa, la pareja completa, con el «sí» escrito de las dos y la exportación previa de cada una (`specs/005-gate-mvp-1/contracts/account-deletion.md`). Es una **operación administrativa excepcional**, limitada al procedimiento autorizado y ensayado, nunca un camino de la app. Sus reglas están en las notas del 18 de noviembre de 2026 de ADR-007, ADR-010 y ADR-013. Resultado de N1 (comprobado el 18 de noviembre de 2026 en `juntia-dev`, caso 1 de 005-T039): `allocations_check_sum` **no** se suspende |
| 25.4 | D3 · Criterio de «falla» del abanico | Menos de 55 fps: menos del 95 % de los fotogramas en ≤ 18,2 ms o alguno de más de 50 ms, con CPU 4×, durante el hover, el foco y el deslizamiento, a 1440 (abanico) y a 390 (pila). Enmienda la 22.2. El laboratorio del PR A midió que solo fallan las **primeras** interacciones (`specs/005-gate-mvp-1/evidence.md`, «GoalStack con 6 metas»). Los fundadores decidieron el 18 de noviembre de 2026 («Sí, primero arreglar») corregir primero ese arranque en el PR B y volver a medir; solo si sigue fallando, la pantalla cae a la lista. **Resultado y excepción (fundadores, 18 de noviembre de 2026, «Excepción MVP-1»):** tras la corrección del PR B, el primer deslizamiento a 390 sigue con un único fotograma de unos 85 ms (71 ms de render de React más el IntersectionObserver de la precarga por viewport del `<Link>` de Next); del segundo al sexto deslizamiento y el primer hover a 1440 cumplen. Se aprueba como **excepción para MVP-1**: la pila **no** pasa a lista, y se revisa cuando se trate la precarga en F02 |
| 25.5 | D4 · Periodo de uso de la 24.10 | Despliegues de producción congelados durante los 7 días; un fallo crítico se corrige en un PR B, el candidato nuevo vuelve a pasar el humo y los 7 días vuelven a empezar. **Enmienda del 25 de noviembre de 2026** (decisión 30): la regla no cambia, pero se aplica al periodo de la **validación por uso real**, que se aplaza (30.6) y ya no precede a la declaración de MVP-1. La congelación del gate tiene una única excepción, acotada a C-1–C-7 (30.2) |
| 25.6 | N2 · Listas largas | Los fundadores no recorren en el teléfono la cuenta de listas largas de `juntia-dev`: revisan las capturas de 005-T027 y T054 |

D1 a D4 se tomaron sobre el plan de la 005 (PR #85, «Para los fundadores») y N1 y N2 sobre sus tareas (PR #86); los fundadores aceptaron las recomendaciones tal como estaban propuestas, y Alejandro las comunicó al gestor en nombre de los dos. Ningún presupuesto de CI, umbral ni spec E2E cambia con esta decisión.

#### Decisión 26: residuo de CLS por fuentes tardías

Tomada por los fundadores el 19 de noviembre de 2026, con las mediciones del PR B de P0-4. Alejandro la comunicó al gestor en nombre de los dos.

| # | Tema | Elección |
| --- | --- | --- |
| 26.1 | CLS = 0 de §15.7 con fuentes que llegan tarde | **Excepción para MVP-1.** Cubre solo este residuo:<br>- **Chromium**, con CPU y red lentas: en Plan, Metas y Balance, 3–4 de cada 50 cargas tienen un CLS ≤ 0,025. Es texto libre que cambia de ancho cuando llegan Onest o Brygada 1918.<br>- **Firefox**: en `/crear-cuenta` a 390, 8 de 15 cargas se desplazan 16–34 px en el primer pintado, antes de que haya fuentes.<br>- **Safari** da 0 en todas las pantallas.<br>D-01, el respaldo calibrado de la 001 (`specs/001-frontend-foundation/evidence.md`), no cambia. La excepción se revisa después de MVP-1. El umbral no se mueve: fuera de este residuo, CLS = 0 sigue bloqueando |
| 26.1 · ampliación (Planes y Actividad) | CLS = 0 de §15.7 en `/actividad/planes`, su detalle y `/actividad` | **Decidida por los fundadores el 3 de diciembre de 2026** («Ampliar la 26.1 (Recomendado)»). Las dos rutas de Planes entran en el residuo de fuentes tardías de la 26.1.<br>- **Mecanismo:** el de la 26.1. Onest llega tarde con `font-display: swap`. Los textos alineados a la derecha, como «Crear plan», la columna «Gastaron» del Histórico y las cifras y rótulos de «Quién pagó» y del desglose, cambian de ancho y se mueven de 3 a 11 px en horizontal (dy = 0). Chromium no cuenta lo que se mueve menos de 3 px; en Windows el mismo cambio es de 0,1 a 2,5 px.<br>- **Por qué Planes falla en todas las cargas:** sus dos rutas no tienen esqueleto propio. Su HTML llega entero antes que las fuentes, así que el primer pintado ya es el contenido. En Inicio y Actividad, el primer pintado es el esqueleto, y el contenido suele llegar después de las fuentes.<br>- **Cifras** (run 47121554989, `main` 6829d27, Chromium con CPU 6× y red lenta, 50 cargas por ruta): la lista, 50 de 50 cargas, con CLS de 0,0000480 a 0,000358; el detalle, 50 de 50 cargas, con CLS de 0,000131 a 0,000157. Todas muy por debajo del tope de 0,025.<br>- **Qué midió el run:** solo 9 tramos, los de Inicio, Actividad y Planes, pedidos con `release_legs`. Pasaron 6 y fallaron 3. Los otros 18 jobs terminaron como «no pedido», sin medir nada. No medido no equivale a pasado.<br>- **WebKit y Firefox:** no medidos. Sus tramos no incluyen las rutas de Planes, y en este run tampoco midieron las demás rutas.<br>- **Origen:** no se puede atribuir al #137. Los tramos de Planes nunca se habían medido. Los nodos y el mecanismo son del PR B, y es posible que D6 (#137) haya adelantado el primer pintado, pero no se separó.<br>- **Actividad:** `cls-actividad-1` falló en 1 de 50 cargas (oscuro, 390), con CLS 0,000221 y el mismo mecanismo; pasó en los runs 46315830501 y 46201658127. **Entra también en la ampliación** (fundadores, 3 dic 2026: «Sí, incluir Actividad (Recomendado)»), como residuo esporádico del mismo mecanismo.<br>- **Estado de T076:** rojo por excepción aprobada (`specs/006-planes/evidence.md`).<br>- **Alcance numérico:** en las dos rutas de Planes y en Actividad, la excepción cubre un CLS ≤ 0,0004 (la opción aprobada decía «con su cifra (≤ 0,0004)»), y solo por el mecanismo de fuentes tardías. **El tope de 0,025 de la 26.1 no se extiende a estas rutas.**<br>- **Revisión:** con D-01, después de MVP-1, igual que la 26.1. Por encima de 0,0004, o con otro mecanismo, CLS = 0 vuelve a bloquear en estas rutas |
| 26.2 | Calibración de D-01 para las cifras | **Afinado**, hecho en el PR B de P0-4 (18 de noviembre de 2026): una cara de respaldo **solo para dígitos**, con `unicode-range` U+0030–0039 sobre Verdana y `size-adjust` de 105,71 % / 94,67 %. Donde no hay Verdana, el respaldo es el de siempre |

#### Decisión 27: Planes, primera funcionalidad de MVP-2

Los fundadores respondieron el 24 de noviembre de 2026 las preguntas Q1–Q23 de la especificación 006 (`specs/006-planes/spec.md`, «Clarifications»). Alejandro las comunicó al gestor en nombre de los dos, y la segunda fundadora las confirmó con el merge del PR de la especificación (#94, 25 de noviembre de 2026). La 27.4 la tomó Alejandro el 25 de noviembre de 2026, y la 27.5 la tomaron los dos fundadores ese mismo día (Alejandro la comunicó en nombre de los dos). **Nada de esto se implementa antes de declarar MVP-1** (spec 005). **Enmienda del 29 de noviembre de 2026** (decisión 31.7): la implementación de Planes **empieza ya**, en ramas de desarrollo y PR con revisión adversarial; lo que espera a la declaración técnica (005-T109) son sus **merges de código y sus despliegues**; sus PR solo de documentos (Plan y Tasks) se pueden mergear antes (precisión del 29–30 de noviembre de 2026, en la decisión 31). El alcance de esta decisión no cambia.

| # | Tema | Elección |
| --- | --- | --- |
| 27.1 | Planes | **Primera funcionalidad de MVP-2.** Un plan (viaje, salida o evento) es una etiqueta adicional de los gastos: no cambia ninguna cifra de Yo, Nosotros, el balance, los presupuestos ni Análisis. Se aceptaron todas las recomendaciones de Q1–Q23 salvo la de **Q12, que cambia**: un plan cerrado **queda bloqueado** (no aparece al anotar, no se le asocian ni quitan gastos y no se edita), se reabre para cambiarlo, y el importe de sus gastos se sigue pudiendo editar. MVP-2 mantiene el tope de specs E2E de P0 (Q20). El detalle está en la especificación; esta fila no la copia |
| 27.2 | ADR-014, fotos de portada | **Aceptado** el 25 de noviembre de 2026: portada privada en Storage para metas y planes, las dos en MVP-2. Enmienda la 24.13 solo en que ADR-014 deja de ser solo de metas. **Enmienda del 30 de noviembre de 2026** (27.9): las portadas se aplazan; ADR-014 sigue aceptado, pendiente de implementación |
| 27.3 | ADR-015, planes y etiqueta de gastos | **Aceptado** el 25 de noviembre de 2026 |
| 27.4 | Gasto compartido pagado con una meta compartida, dentro de un plan (Q24, opción A) | La parte cubierta con la meta aparece en «Quién pagó» como una línea propia, «Pagado con la meta {meta}», que no se asigna a ninguno de los dos. El gasto cuenta completo en el total del plan y en el desglose por categoría (Q7). El «pagó» y el «le corresponde» de un plan son **cifras derivadas propias del plan** (ADR-015 §4), no `gross_paid` ni las asignaciones guardadas: descuentan la parte cubierta con la meta, solo con usos aplicados, y reparten lo que queda con la proporción de las asignaciones originales (confirmado por los fundadores el 25 de noviembre de 2026). Se recalculan cuando cambia el uso de la meta. Quedan intactos `gross_paid` (§5.1), las asignaciones originales, `net_owed`, Balance, que sigue siendo el único saldo real, y ADR-010. La «Diferencia en este plan» es informativa y puede no coincidir con Balance |
| 27.5 | Comps de Planes y total en Yo | **Comps aprobados** el 25 de noviembre de 2026: «Juntia DS v1 - 10a Planes 06-1-06-4» y «10b Planes 06-5-06-9», del proyecto de Claude Design `caabf357-a0df-4048-886f-8c46c8979c5a`, con los tres ajustes obligatorios hechos: la foto hasta 15 MB, las variantes de eliminar con 13 y 12 gastos, y la línea de Q24 en 06·3h. **Decisión visual:** en Yo, la tarjeta de un plan de la pareja muestra el total compartido, el mismo que ven los dos, y nunca suma los privados de quien mira (Q6, Q9). El detalle y las `[V]` que siguen abiertas están en `specs/006-planes/design-comps.md` |
| 27.6 | Tarjeta del plan activo en Inicio (D1, opción b; precisa Q3) | **Decidida el 30 de noviembre de 2026** (texto literal abajo). Se muestra el plan que sugeriría Anotar en ese contexto: activo, compatible con el contexto y con fechas que incluyen hoy; si no hay ninguno, no hay tarjeta. Entre varios elegibles, desempate determinista: `starts_on` más reciente, después `created_at` más reciente y después mayor `id`, el mismo criterio de la sugerencia de Anotar. Un plan sin `starts_on` (solo con fin) queda detrás de cualquiera que lo tenga (`specs/006-planes/plan.md`, D1). En Yo, un plan de la pareja muestra su total compartido (27.5). **Gate de diseño:** la tarjeta necesita un **comp aprobado** por los fundadores (Inicio a 390 y 1440, claro y oscuro) antes de implementarse; no bloquea las demás pantallas. Detalle: spec 006, «Session 2026-11-30», D1. *Precisada por la 27.17* (2 de diciembre de 2026): en Inicio · Yo también son elegibles los planes de la pareja; las fechas y el desempate no cambian |
| 27.7 | Deshacer Mover a Pareja con plan privado (D2, opción a) | **Decidida el 30 de noviembre de 2026** (texto literal abajo). El gasto privado restaurado recupera su plan privado si sigue elegible: existe, está activo y es del mismo usuario. Si dejó de serlo, el Deshacer se hace igual y el gasto queda sin plan, con un aviso. Una sola transacción, privacidad, idempotencia y sin doble conteo. Detalle: spec 006, «Session 2026-11-30», D2; ADR-015 §5 |
| 27.8 | Qué asociación recupera ese Deshacer (F125-5) | **Decidida el 30 de noviembre de 2026** (texto literal abajo). La fuente de verdad es la asociación **original**, la que tenía el gasto privado antes de Mover a Pareja, nunca la que se puso al gasto compartido durante los 60 s de la ventana. La etiqueta posterior se queda como historial del gasto anulado, sin afectar las cifras. Con un plan original compartido, se recupera según ADR-015, incluida la excepción del plan compartido cerrado (Q23). **Q6 no cambia:** un gasto privado sí se puede asociar a un plan compartido. La ventana de 60 s y el alcance de Planes no cambian. Detalle: spec 006, «Session 2026-11-30», F125-5, y FR-015 |
| 27.9 | Portadas de planes y metas (P-1, opción d) | **Decidida el 30 de noviembre de 2026** (texto literal abajo): **las portadas se aplazan**. El PR C de Q1 sale de la spec 006. Planes usa los fallbacks visuales aprobados (tinte, inicial en serif e ícono Phosphor, como `GoalCard` `[A]`), y las metas siguen como en MVP-1. **ADR-014 sigue aceptado, pendiente de implementación** (nota fechada allí), sin cambiar su decisión. Lo que la spec 006 exigía de las fotos queda **trasladado, no eliminado**, con la marca «Trasladado (P-1 d, 30 nov 2026)». Las portadas quedan pendientes en `docs/BACKLOG_MVP2.md`. Enmienda la 27.2 solo en el momento: ADR-014 ya no se implementa con Planes |
| 27.10 | Sonda de ADR-015 V1 | **Decidida el 30 de noviembre de 2026**, con el mismo texto literal que la 27.9: la sonda pasa a ser la **primera tarea bloqueante del PR A** de Planes, **con parada si falla**. La prueba definitiva reproduce los roles, los permisos y el `auth.uid()` reales. Deja de ser una condición del merge del Plan. Detalle: `specs/006-planes/plan.md`, «Verificaciones `[V]` que toca el slice» |
| 27.11 | Exportación de los planes (opción b) | **Decidida el 30 de noviembre de 2026** (texto literal abajo), durante el PR A de Planes (#128). El JSON lleva una colección nueva `outings` con los planes que ve quien exporta, y cada movimiento exportado lleva un **`outing_ref` propio del archivo** (`1`, `2`, …), `null` si no tiene plan, que lo une con esa colección **sin exponer ningún id de la base**. Cada plan de `outings` lleva su `outing_ref`. La numeración sigue el orden de la colección (`created_at` y, a igualdad, el id, que ordena pero no sale) y solo vale dentro de ese archivo. El CSV añade `outing_name` como **última columna**, vacía si no hay plan, y no lleva `outing_ref`. Sustituye al `outing_id` del Plan, que contradecía el contrato de exportación de la 002, que no saca identificadores internos. Detalle: `specs/006-planes/research.md`, R14 |
| 27.12 | Protocolo de restauración de Planes (`AGENTS.md` 17) | **Autorizado el 30 de noviembre de 2026** (texto literal abajo), durante el PR A de Planes. Con el mismo patrón que las metas: `outings` y `outing_transactions` entran en el **orden de carga** (después de los gastos y antes de `audit_events`) y en el **manifiesto** (recuento y huella en el ensayo). Solo si el respaldo trae etiquetas, se suspenden **por nombre** los dos triggers de la etiqueta, `outing_tags_compatible` y `outing_tags_closed_guard`, **solo durante la carga** y dentro de su transacción, y después se reactivan y se comprueba que quedan activos. **Cualquier fallo de la carga revierte también la suspensión** de los triggers (rollback de la misma transacción). Las etiquetas se cargan tal cual, sin eventos nuevos, y `check-invariants.sql` gana el invariante `outing-tag`. La restauración real de MVP-1 (V14) sigue con el protocolo actual: este cambio no llega a producción antes de 005-T109 (31.7). Detalle: `specs/006-planes/research.md`, R15 |
| 27.13 | Precisión de plataforma del rol `juntia_outing_relay` | **Precisión técnica aprobada por el gestor** el 30 de noviembre de 2026 en el PR A de Planes, con el precedente de `juntia_membership` (003), y aceptada por la revisión adversarial del #128. No es una decisión de los fundadores. En Supabase alojado (PostgreSQL 17), crear el rol da automáticamente a `postgres` una membresía con `ADMIN`, sin `INHERIT` ni `SET` (concedida por `supabase_admin`), que `postgres` no puede revocar. Sin `INHERIT` ni `SET`, `postgres` no hereda los privilegios del rol ni puede asumirlo. Su `ADMIN` le permitiría volver a concederse `SET`, y eso queda dentro del **límite de confianza del migrador** ya declarado: quien controla las migraciones puede saltarse esa frontera, y se controla revisando las migraciones. **Ningún rol de la app es miembro** del rol. «Sin miembros» significa: ninguna membresía salvo esa automática, exacta, que la prueba pgTAP afirma. Detalle: `specs/006-planes/research.md`, R6 |
| 27.14 | Reglas del PR B de Planes (#130): «Añadir gastos», Anotar, «Cerrado el {fecha}» y el bloque «Solo tú lo ves» | **Puntos 1 a 3: reglas que el código ya aplica, resueltas por la jerarquía** (`CLAUDE.md` §3: la spec y sus decisiones de los fundadores mandan sobre el paquete de diseño), que el gestor confirmó el 1 de diciembre de 2026; no son decisiones nuevas de los fundadores. **Puntos 4 y 5: decisión de Alejandro** del 1 de diciembre de 2026 (texto literal abajo) y su aplicación. (1) **«Añadir gastos» en un plan de la pareja (06·4): manda Q6, no el comp.** La hoja lista los compartidos de la pareja sin plan y, aparte, bajo «Solo tú lo ves», los privados **propios** sin plan; nunca lista, cuenta ni insinúa los privados del otro. La nota del comp («Los privados… no aparecen») solo vale tal cual en Nosotros. (2) **Anotar (06·5): el selector filtra por contexto.** En Yo, solo planes personales; en Nosotros, solo los de la pareja. Q6 se cumple desde «Añadir gastos» y desde el campo Plan de Editar gasto, no desde Anotar (FR-050, 06·5c y D1(b)). (3) **«Cerrado el {fecha}» (06·9) se lee de `updated_at`, sin columna nueva.** Mientras un plan está cerrado, nada cambia su `updated_at`: editarlo se rechaza, el cierre repetido no escribe y el relevo solo toca etiquetas. Lo cubre pgTAP (`14c_outings_move.test.sql`), coherente con Q6 (a). (4) **El bloque «Solo tú lo ves» del detalle va solo en Yo** (F44-1). En Nosotros, el servidor no envía los totales ni las filas privadas propias, y un plan personal abierto en Nosotros da «No encontramos este plan». El comp 06·3f se adapta en este punto. (5) **«Añadir gastos» en Yo y en Nosotros** (aplicación de 1 y 4): en Yo, los privados propios aparte (Q6); en Nosotros no viajan privados y la nota es la del comp. El aviso «Añadimos N gastos a {plan}» va **sin «Deshacer»**: era una propuesta `[P]` del comp, y el contrato no tiene forma de quitar varios gastos de una vez, así que deshacerlo no sería atómico |
| 27.15 | Propuestas del comp de Planes no adoptadas en MVP-1 | **Decididas por los fundadores el 1 de diciembre de 2026** (textos literales abajo). (6) **«Reabierto hoy» (06·9c, `[P]`) no se implementa en MVP-1.** Se conservan el aviso «{plan} volvió a Activos», la reapertura y su auditoría (FR-042), sin columnas, sin lectura de `audit_events` y sin nada que la simule. **Reconsiderable en MVP-2.** (7) **La sugerencia «¿Es de {plan}?» en la vista inicial de Anotar a 390×844 (F130-8) se acepta.** Al abrir, sin foco, puede quedar a medias detrás de «Guardar»: ocupa de 736 a 780 px y el pie empieza en 764. Es el mismo patrón que la fila «Pagó {nombre} · 50/50» en Nosotros. El selector «Plan» siempre se ve entero, y la sugerencia se ve entera con el foco o al desplazar (probado en `outings.a11y.ts`). No se cambia la estructura de la hoja |
| 27.16 | Riesgo residual y limitación del PR B de Planes | (8) **Mover a Pareja y la asociación con un plan (F130-11): riesgo residual aceptado por los fundadores** el 1 de diciembre de 2026 (texto literal abajo), **no un defecto corregido**. **El riesgo:** entre la segunda lectura de la asociación (antes de confirmar) y la escritura `reclassify_to_shared` queda una ventana. Cambiar la etiqueta no sube la versión del gasto (Q15), así que `expectedVersion` no la protege. **Lo que sí se garantiza:** el servidor aplica bajo su bloqueo la regla vigente (privado cerrado → JT302; privado activo → `outing_dropped`; de la pareja → `outing`); el aviso final usa su resultado efectivo; y se mantienen la atomicidad, la privacidad, la idempotencia y la integridad monetaria. **Condiciones:** sin cambio del contrato SQL, sin reabrir el PR A y sin migraciones; la segunda lectura no se presenta como garantía atómica. **Mejora para MVP-2, antes de abrir al público:** que `reclassify_to_shared` reciba la asociación esperada y la compare bajo el bloqueo; requiere migración y ADR (`docs/BACKLOG_MVP2.md`). (9) **Abrir en otra pestaña un compartido de un plan visto desde Yo (F130-17): limitación documentada, menor.** El clic normal abre el movimiento en Nosotros (F130-12). Una pestaña nueva usa la cookie de contexto del dispositivo (F44-1), porque la ruta no admite el contexto en la URL. No se cambia el contexto global ni se crea un mecanismo nuevo |
| 27.17 | Elegibilidad de la tarjeta de Inicio (D3) y comp 12 «Planes en Inicio» (006-T067) | **Decidida por los fundadores el 2 de diciembre de 2026** (textos literales abajo); precisa la 27.6. **Elegibilidad por contexto:** en Inicio · Yo son elegibles los planes personales propios **y** los de la pareja; en Inicio · Nosotros, solo los de la pareja; en Anotar · Yo siguen siendo solo los personales, sin cambios (27.14, punto 2). Nunca es elegible un plan personal ajeno. Las reglas comunes no cambian: plan activo con fechas que incluyen hoy en Bogotá y el desempate de la 27.6, calculados por la misma función (`pickSuggestedOuting`), que recibe la elegibilidad del contexto como parámetro, sin una segunda lógica de fechas. En Yo, un plan de la pareja muestra solo su total compartido (27.5). **Comp 12 aprobado:** Alejandro, sobre el comp con sus notas, «lo veo bien»; con eso quedan aprobadas sus propuestas `[P]` dentro del alcance de la tarjeta, incluida la variante de pantallas bajas (con menos de 740 px de alto útil, la tarjeta va justo después de «Anotar gasto»). Las `[V]` del comp siguen siendo verificaciones. **No se adopta del comp:** el cambio de la línea de saldo de Nosotros («Queda como hoy (Recomendado)»), el módulo de Balance a 1440 ni «Monto y categoría» en Anotar. **Continuidad (D4):** la franja de tinte (`plan-photo-{id}`) crece hasta el héroe del detalle desde la tarjeta de Inicio y desde la de la lista (06·1), en el PR de T068; con movimiento reducido, un fundido de 120 ms. **Inicio vacío (D5):** sin movimientos del mes y con un plan en curso, la tarjeta va antes del estado vacío. **Ruta (D6):** para que la continuidad funcione desde Inicio, la lista de movimientos y su esqueleto pasan al grupo `actividad/(movimientos)/`, como `metas/(lista)/`, sin cambiar las URL; el detalle de un movimiento y el de un plan esperan al servidor como `/metas/[id]`. **Ampliada** («Sí, ampliar D6 (Recomendado)»): Inicio y su esqueleto pasan también a un grupo, `(app)/(inicio)/`, sin cambiar las URL; al salir de Inicio, las rutas sin esqueleto propio esperan al servidor, y recargar Inicio sigue mostrando su esqueleto. **«Atrás» del navegador (D7):** con el «atrás» del navegador o con el gesto del teléfono, la vuelta no anima; es una limitación aceptada, sin mecanismo nuevo ni ADR, y «volver la devuelve a su sitio» se cumple con el «Volver» de la app. **iPhone real (D8):** la tarjeta en una pantalla baja (tipo SE) y con la letra grande del sistema se comprueba en un iPhone real con V4, en el nivel B, como ampliación de su alcance (005, `contracts/human-verifications.md`); V3, V5 y el resto de V4 no cambian. **«Volver» a Inicio (D9):** si se llegó al detalle desde la tarjeta, «Volver» es el atrás del historial, con el origen recordado en memoria (patrón de goal-journey): al instante, con el mismo scroll y sin esqueleto; sin origen recordado, `?desde=inicio` validado contra una lista cerrada lleva a Inicio y, si no, a la lista. La vuelta a Inicio no anima: limitación aceptada, junto a D7, sin caché ni umbral nuevos. Detalle: spec 006, «Session 2026-12-02»; `specs/006-planes/design-comps.md`, «Comp 12». **Nota del 9 de diciembre de 2026** (PR #165, texto literal abajo): con el enlace «Ver todos los planes» debajo de la tarjeta, el umbral de la variante de pantallas bajas sube de 740 a **810 px** de alto útil, aprobado por Alejandro tras la medida del CI; sustituye a una aprobación anterior del mismo día para 784 px. El «menos de 740 px» de esta fila se conserva como el umbral aprobado el 2 de diciembre de 2026. Medición, motivo y prueba: `specs/006-planes/evidence.md` §6 |

**Decisiones de los fundadores durante el Plan de la 006 (30 de noviembre de 2026).** El gestor transmitió los textos, que se reproducen literalmente tal como figuran en `specs/006-planes/spec.md` («Clarifications», Session 2026-11-30) y en `specs/006-planes/plan.md` («Para los fundadores»). Si una fila y el texto literal difieren, manda el texto literal.

**D1 y D2 (27.6 y 27.7):**

> Sí, aprobamos D1(b) y D2(a).
>
> **D1(b):** utilizar el mismo criterio de selección de plan que Anotar, respetando el contexto, las fechas y el estado activo. Si existen varios planes elegibles, seleccionar el más reciente con un criterio determinista. Presentar el diseño de la tarjeta de Inicio para aprobación antes de implementarla. Esto no bloquea el desarrollo de las demás pantallas.
>
> **D2(a):** Deshacer Mover a Pareja restaura la asociación original al plan privado si sigue activo y pertenece al mismo usuario. Si dejó de ser elegible, restaurar el gasto privado sin plan. Garantizar atomicidad, privacidad, idempotencia y ausencia de doble conteo.
>
> Registrar ambas decisiones y reconciliar la spec y el Plan donde corresponda.

**F125-5 (27.8):**

> Sí, aprobamos la recomendación de F125-5.
>
> Deshacer Mover a Pareja debe recuperar la asociación original del gasto, no la que se haya establecido posteriormente durante los 60 segundos.
>
> Si el plan original era privado y sigue siendo elegible, se recupera. Si se cerró, se eliminó o el gasto originalmente no tenía plan, se restaura sin plan.
>
> Si originalmente pertenecía a un plan compartido, recuperar esa asociación conforme a las reglas ya autorizadas de ADR-015, incluida la excepción del plan compartido cerrado.
>
> La etiqueta posterior del gasto compartido no se transfiere al gasto restaurado. Se conserva únicamente como historial del gasto anulado, sin afectar las cifras.
>
> Precisar que Q6 sí permite asociar gastos privados a planes compartidos. No cambiar esa regla.
>
> Garantizar atomicidad, privacidad, idempotencia y ausencia de doble conteo. Registrar la decisión y añadir los casos al dataset y a las pruebas del PR A.
>
> No modificar la ventana de 60 segundos ni ampliar el alcance de Planes.

**P-1 y sonda de ADR-015 V1 (27.9 y 27.10).** A la pregunta «¿Aprueban aplazar las fotos de portada y mover la sonda V1 al inicio del PR A?», la respuesta literal fue:

> Sí, las dos.

**Decisiones del PR A de Planes (30 de noviembre de 2026; 27.11 y 27.12).** Alejandro las comunicó al gestor durante el PR A (#128). Los textos literales se reproducen tal como figuran en `specs/006-planes/research.md` (R14 y R15).

**Exportación (27.11).** La respuesta literal:

> si a las 3

Según el gestor, que hizo las tres preguntas de ese «sí» (R14 no las enumera), eran la opción (b) de la exportación y dos operativas: los reinicios de `juntia-dev` y los pushes en Draft. Solo la primera es una decisión de producto, y es la que registra la 27.11.

**Protocolo de restauración (27.12).** La respuesta literal:

> autoriza

**Decisiones del PR B de Planes (1 de diciembre de 2026; 27.14 a 27.16).** El gestor hizo las preguntas durante el PR B (#130, merge `20c0511` del 2 de diciembre de 2026), y Alejandro respondió. Los puntos 1 a 3 de la 27.14 no tienen texto literal de los fundadores: son reglas de la jerarquía que el gestor confirmó.

**Bloque «Solo tú lo ves» solo en Yo (27.14, punto 4).** A la recomendación del gestor, la respuesta literal:

> dale

**«Reabierto hoy» (27.15, punto 6).** La respuesta literal:

> Sí, aprobado

**F130-8 (27.15, punto 7).** La respuesta literal:

> (c) Aceptarlo

**F130-11 (27.16, punto 8).** A la pregunta «¿Ratifican F130-11 como riesgo residual aceptado, con las condiciones de GPT?», la respuesta literal:

> Sí, ratificado

La 27.16, punto 9 (F130-17), es una limitación documentada en la revisión del PR B, sin decisión propia de los fundadores.

**Tarjeta de Inicio y comp 12 (2 de diciembre de 2026; 27.17).** El gestor hizo las preguntas durante 006-T067 y transmitió las respuestas.

**Inicio · Yo con planes de la pareja (D3).** A la pregunta de si en Yo también son elegibles los planes de la pareja, la respuesta literal:

> (a) Sí, también de la pareja (Recomendado)

**Comp 12.** Alejandro, sobre el comp «Juntia DS v1 - 12 Planes en Inicio» con sus notas:

> lo veo bien

**Línea de saldo de Nosotros.** A la pregunta «¿Qué hacemos con esa línea?», la respuesta literal:

> Queda como hoy (Recomendado)

«Monto y categoría» en Anotar no se adopta por indicación del gestor: queda fuera del alcance de la tarjeta.

**Continuidad de la franja (D4).** A la pregunta «Tarjeta de Planes en Inicio (PR #137): el comp aprobado pide que, al tocar la tarjeta, su franja de color crezca hasta la cabecera del detalle del plan, «igual que desde la lista en 06·3». Pero esa animación tampoco existe hoy desde la lista de Planes: no entró en el PR B. ¿Qué hacemos?», con las opciones «Para después (Recomendado)» y «Hacerla ya aquí», la respuesta literal:

> Hacerla ya aquí

**Inicio sin movimientos del mes (D5).** A la pregunta «El comp no cubre este caso: Inicio todavía sin gastos en el mes (por ejemplo, el 1 de diciembre), pero con un plan en curso que empezó el 28 de noviembre. ¿Se muestra la tarjeta?», la respuesta literal:

> Sí, antes del vacío (Recomendado)

**Ruta de Actividad para la continuidad desde Inicio (D6).** A la pregunta «La animación de la tarjeta (D4) ya funciona desde la lista de Planes, pero desde Inicio no: al abrir el detalle aparece primero el esqueleto de Movimientos y la franja no encuentra a dónde crecer. ¿Cómo lo resolvemos?», con las opciones «A: reorganizar la ruta (Recomendado)» y «B: sin animación desde Inicio», la respuesta literal:

> A: reorganizar la ruta (Recomendado)

**Ampliación de D6.** A la pregunta «Para que la tarjeta anime desde Inicio, no basta con reorganizar Movimientos: hay que separar también el esqueleto de Inicio en su propio grupo (sin cambiar URLs). Efecto: al salir de Inicio hacia un detalle (movimiento, plan, meta) o a Cuenta, ya no aparece al instante el esqueleto de Inicio; la app se queda en Inicio con la tarjeta presionada hasta que llega el detalle. Medido en juntia-dev, el tiempo hasta ver el detalle es el mismo: entre 0,9 y 1,5 s. ¿Lo aprueban?», con las opciones «Sí, ampliar D6 (Recomendado)» y «No, sin animación desde Inicio», la respuesta literal:

> Sí, ampliar D6 (Recomendado)

**El «atrás» del navegador (D7).** A la pregunta «Al volver con el botón «atrás» del navegador o con el gesto del teléfono, Next 16 no anima: solo anima el «Volver» de la propia app. ¿Qué hacemos?», con las opciones «Aceptarlo (Recomendado)» y «Mecanismo nuevo con ADR», la respuesta literal:

> Aceptarlo (Recomendado)

**La tarjeta en un iPhone real (D8).** A la pregunta «GPT pide decir dónde se prueba en un teléfono real la tarjeta en pantallas bajas (tipo iPhone SE) y con la letra grande del sistema. Ninguna verificación actual lo cubre. ¿Dónde lo ponemos?», con las opciones «Pantalla baja con V4 (Recomendado)», «Ambas con V4 en B» y «Pantalla baja en B, letra en C», la respuesta literal:

> Ambas con V4 en B

**«Volver» a Inicio (D9).** A la pregunta «"Volver" desde el detalle de un plan ya regresa a Inicio si entraron desde la tarjeta, pero la animación de regreso no funciona: Next pinta primero el esqueleto de Inicio. ¿Cómo quieren el regreso?», con las opciones «Atrás instantáneo (Recomendado)», «Ir a Inicio sin animación» y «Caché de Inicio para animar» (`staleTimes`, un umbral nuevo), la respuesta literal:

> Atrás instantáneo (Recomendado)

**Umbral de pantallas bajas (nota de la 27.17, 9 de diciembre de 2026).** El enlace «Ver todos los planes» del PR #165 hacía que «Anotar gasto» no cupiera sobre la barra a 740 px en Nosotros. A la pregunta con la medida del CI, la respuesta literal de Alejandro fue:

> 810 px (Recomendado)

Sustituye a su respuesta anterior del mismo día, dada con una medición local que se quedó corta:

> Sí, 784 px (Recomendado)

**La tarjeta de Yo de un plan de la pareja** (decisión visual del 25 de noviembre de 2026; total compartido, nunca la suma de los privados de quien mira) ya consta en la 27.5 y no cambia.

**Desviaciones del despliegue de Planes, ratificadas por los fundadores el 2 de diciembre de 2026** («Sí, ratificamos»; texto en `specs/006-planes/tasks.md`, T074 y T075): el GO del PR A sobre `f69dbc5` y el despliegue sobre `7a5146c`, con la equivalencia acreditada después (006-T045); el «Sí, sin copia», limitado a las dos migraciones de Planes (006-T046), y las siguientes con la regla general de la decisión 32.4 (PR #135); y la aprobación de las cinco propuestas `[P]` después del merge del PR B (006-T074 y T075), aceptada como excepción de ese PR. Desde entonces, la aprobación va antes del merge.

Las filas 27.6 a 27.17 no cambian la 27.1 a la 27.5 salvo lo dicho en la 27.9 sobre el momento de ADR-014, ni las decisiones 30 y 31: los merges de código y los despliegues de Planes siguen esperando a la declaración técnica (005-T109; 31.7). *Constancia:* hasta el PR del maestro de Planes (#134), la frase decía «Las filas 27.6 a 27.13», y hasta el #136, «Las filas 27.6 a 27.16»; la declaración técnica se hizo el 2 de diciembre de 2026 (§15.1), y los PR A y B de Planes están en `main` y en producción desde ese día.

#### Decisión 28: planificación financiera integral, hoja de ruta posterior a MVP-1 y una spec en implementación y otra en documentación

Los fundadores propusieron el 25 de noviembre de 2026 llevar Juntia a una planificación financiera integral, en cuatro bloques provisionales A–D (`docs/propuestas/planificacion-financiera-integral.md`, PR #97). El gestor la analizó en `docs/propuestas/analisis-planificacion-financiera.md` (PR #98, mergeado el 25 de noviembre de 2026 tras la revisión adversarial, con los hallazgos F98-1 a F98-14 cerrados). Los fundadores respondieron ese mismo día las preguntas Q1–Q19 del análisis (§9) y la regla de N-8 (§8.4 y §12). Alejandro las comunicó al gestor en nombre de los dos. **Esta decisión las registra**: dejan de ser «respuestas propuestas» con el merge del PR de la decisión 28 (#99).

El análisis **no es autoridad**: esta decisión lo cita para el detalle y no lo copia. Si el análisis y esta decisión difieren, manda esta decisión. La propuesta original no se modifica: es el registro de lo que pidieron los fundadores.

| # | Tema | Elección |
| --- | --- | --- |
| 28.1 | Respuestas Q1–Q19 | **Se aceptan tal como figuran en el análisis, §9**, con sus precisiones (Q7, Q8, Q9, Q12, Q13 y Q15) y las tres preguntas añadidas en la revisión (Q17 a Q19). Las filas 28.2 a 28.17 las resumen; el texto completo, la «Q8 revisada» y el procedimiento de evidencia de Q15 están en el análisis |
| 28.2 | Alcance de MVP-2 (Q1; N-1) | **Planes + Recurrentes y calendario + Presupuesto integral v1.** El resto se desarrolla de forma progresiva, sin límites artificiales que impidan avanzar si las entregas terminan antes. Enmienda §11, «MVP-2» (nota allí) |
| 28.3 | Hoja de ruta posterior a MVP-1 (Q3) | **Planes → Recurrentes y calendario → Presupuesto integral v1 (sin liquidez) → Créditos y deudas → Cuentas, activos y patrimonio → Flujo y liquidez → Proyecciones y escenarios.** Estadísticas y sugerencias es independiente y se prioriza según evidencia (Q4). Planes conserva su número y su nombre: es la spec 006. Los nombres de las specs nuevas posteriores son **provisionales** y **ninguna de ellas tiene número**: cada una lo recibe al abrirse, de una en una, según 28.18. Las etiquetas de letra del análisis (R, P1, D, K, P2, E, S) son solo de trabajo. La cadencia entre specs y los periodos de observación por riesgo son los del análisis §8.3. **Enmienda del 2 de diciembre de 2026 (decisión 32.2 y 32.3):** las observaciones con datos reales de P1 y K se sustituyen por pruebas con datos ficticios, como riesgo aceptado, y la revalidación con datos reales de P1, K, P2 y E pasa al nivel B; S queda fuera. El orden no cambia. El objetivo de terminar 2026 con Planes y Recurrentes, y si se puede el Presupuesto integral v1, es **orientativo**: no es un compromiso de fecha ni autoriza a recortar alcance o calidad |
| 28.4 | Grupos de más de dos (Q2; N-2) | **Detrás de la hoja de ruta de 28.3.** Se mantiene la compatibilidad de la arquitectura con N miembros (§15.5), sin construir ahora su experiencia. El resto de MVP-3 no cambia. Enmienda §11, «MVP-3» (nota allí) |
| 28.5 | Planes (Q5) | **Primera y sin cambios.** La decisión 27 y la spec 006 quedan intactas |
| 28.6 | Recurrentes, presets y aportes programados (Q4, Q17) | Las recurrencias (backlog, fila 3) y los aportes programados como recurrencia de tipo «aporte a meta» (fila 7) van en la spec de **Recurrentes y calendario**. Los **presets de captura** (fila 4) van en la misma spec como **concepto distinto**: un preset es una plantilla para anotar rápido y no genera obligaciones, movimientos previstos ni compromisos de presupuesto. La separación conceptual está decidida. Se evalúa reutilizar componentes y lógica **sin imponer una entidad común**: si comparten tabla o entidad lo decide el Plan de esa spec. También **se evalúa separarlos en PR independientes** dentro de la misma spec, con una condición obligatoria: los presets no retrasan innecesariamente el núcleo de recurrencias. Las estadísticas (fila 5) y DEC-R01-S (fila 6) van a la spec de estadísticas y sugerencias |
| 28.7 | Forma del presupuesto integral y su nombre (Q6, Q19) | **Capa nueva.** Los presupuestos por categoría (ADR-004, 22.7 y 22.8) y sus métricas quedan intactos. Se evita «plan del mes». Preferencia inicial: **«Distribución mensual»**, **sin cerrar**: el nombre se evalúa en la spec y los comps, en Yo y en Nosotros, y entra en `docs/GLOSSARY.md` solo cuando se apruebe. **Resuelta** el 10 de diciembre de 2026: «Distribución mensual» (34.24) |
| 28.8 | Dónde vive lo nuevo y los avisos (Q10, Q11) | Recurrentes y el presupuesto integral, como **rutas hijas de Plan**, igual que Análisis (22.5); la navegación de §15.3 no gana destinos. La de patrimonio se evalúa con comps en su spec. Los avisos, **solo dentro de la app**, inicialmente |
| 28.9 | Ingreso compartido (Q7) | **Privado en v1** (§7.3 no cambia). El ingreso externo lo registra solo quien lo recibe, por lo recibido; se distingue la participación económica del dinero efectivamente recibido, sin ingresos ficticios por repartos no ejecutados. Garantías (F98-8; análisis §7.1):<br>- una transferencia interna ya ejecutada entre los dos **no es un segundo ingreso económico**. Ejemplo ficticio: llega un arriendo de $1.000.000 a la cuenta de A, que A registra; si A le pasa $500.000 a B, B no los registra como ingreso;<br>- **v1 no representa bien esa transferencia**, ni como salida de A ni como entrada de B: es una limitación conocida;<br>- en Nosotros, que no haya ingresos compartidos registrados **no equivale a cero**: se dice que no hay ninguno registrado, como `null` ≠ 0 en DEC-R01;<br>- **ADR-f** (transferencias y saldos) y **ADR-j** (ingreso compartido) siguen pendientes; el ingreso compartido se revisa antes de la spec de cuentas, activos y patrimonio |
| 28.10 | Cuota inicial y cuota del crédito antes de deudas y patrimonio (Q8) | **(a) Por defecto, un gasto real al pagar; (b) con reserva previa real, el gasto financiado con meta** que ya existe (ADR-010), con sus aprobaciones y reversiones. **Nunca se registra una cuota ya pagada a un tercero como un mero aporte a una meta**; los aportes previos para reservar el dinero antes del pago sí se permiten (opción (b), ADR-010 y los aportes programados de 28.6). No se exige crear una meta. La cuota del crédito es un gasto real rotulado «sin desglosar», con las cuatro condiciones del análisis §9. Limitación aceptada: estos pagos entran en `gasto_consumo`, y su efecto sobre `total_destinado_neto` sale solo de DEC-G04. Vincular o reclasificar los históricos es una posibilidad que se evalúa, **no una migración garantizada** |
| 28.11 | Privacidad (Q9) | **Privado por defecto, sin «total del hogar».** Cada elemento se comparte explícitamente cuando su spec lo soporte. Los agregados y los escenarios compartidos usan solo lo compartido. Los escenarios privados pueden usar lo propio y lo compartido a lo que su dueño tenga acceso, sin exponer resultados privados (análisis §7.2) |
| 28.12 | Proyecciones (Q12) | **Simulaciones deterministas con supuestos visibles**, nunca predicciones. Las integrales van en la spec de proyecciones y escenarios. El simulador de amortización de un crédito puede ir en la spec de créditos y deudas cuando su ADR esté aceptado. La 22.9 sigue rigiendo el Análisis |
| 28.13 | Tope E2E (Q13) | **Se mantiene** para Recurrentes y el presupuesto integral (ADR-011 §3; spec 006, Q20). Se revisa antes de créditos y deudas y de cuentas y patrimonio. El tope no impide probar los invariantes en su capa |
| 28.14 | Crédito v1 (Q14) | COP, tasa fija, cuota fija, método francés, componentes separados y abonos con reducción de plazo o de cuota. **Fuera por ahora:** UVR, tasa variable y tarjetas |
| 28.15 | Evidencia de amortización (Q15) | **Dos clases que no se mezclan:** casos sintéticos reproducibles en el repositorio y contraste con referencias bancarias reales **fuera** del repositorio, del que solo entra el resultado, sin datos (análisis §9, «Procedimiento de evidencia») |
| 28.16 | Desactualización (Q16) | Umbrales por tipo de dato, visibles y calibrables con evidencia de uso |
| 28.17 | Documentación de Recurrentes durante el gate (Q18) | **Sí, solo documentación**: spec, ADR propuestos y diseño. Sin implementación, migraciones ni despliegues. Solo después de los cuatro prerrequisitos de 28.19 |
| 28.18 | Una spec en implementación y otra en documentación activa (N-8; análisis §8.4 y §12) | **Como máximo una spec en implementación y una spec en documentación activa a la vez**, con diez condiciones:<br>1. nunca se implementan dos specs funcionales a la vez;<br>2. nunca hay dos specs nuevas en documentación activa a la vez;<br>3. la documentación de la siguiente puede adelantarse cuando la anterior está en implementación o bloqueada por un gate externo;<br>4. la spec prioritaria conserva la precedencia: si vuelve a documentación, se pausa la de la siguiente;<br>5. cada spec conserva sus propios gates de Specify, Clarify, Plan, Tasks e Implementation (ADR-012 §3.1);<br>6. ninguna spec empieza su implementación hasta que sus dependencias y la spec anterior estén aceptadas;<br>7. las decisiones, ADR y diseños de una spec posterior no modifican unilateralmente los contratos de la anterior;<br>8. el trabajo en paralelo va en ramas y worktrees independientes (`AGENTS.md` 14b);<br>9. el trabajo documental no provoca despliegues de producción, no altera el candidato de MVP-1 ni interfiere con su gate (**precisión de la decisión 31.8:** Vercel sí despliega cada merge documental a `main`, sin cambiar el código servido; antes de cada verificación en producción se registra el SHA servido y su equivalencia con el candidato, y no se mergea nada durante las sesiones que lo requieren);<br>10. el gate de siete días de MVP-1 sigue intacto (24.10, 25.5). **Enmienda del 25 de noviembre de 2026** (decisión 30.9): el gate de MVP-1 sigue intacto salvo la excepción acotada a C-1–C-7 (30.2); la aceptación técnica conserva todas sus verificaciones, y la validación de siete días se conserva, aplazada (30.6), con la 25.5 aplicada a su periodo.<br>**Enmienda del 29 de noviembre de 2026** (decisión 31.7): la implementación de Planes **ya no espera a la declaración de MVP-1** para empezar: empieza en ramas y PR con revisión adversarial, y sus **merges de código y sus despliegues** esperan a la declaración técnica (005-T109). Sus PR solo de documentos (Plan y Tasks) se pueden mergear antes, y con ellos se cierran sus gates (precisión del 29–30 de noviembre de 2026, en la decisión 31). Es la única excepción a la condición 6 en lo que toca a Planes y MVP-1. En la regla operativa, el momento «al declarar MVP-1» pasa a ser, para Planes, el inicio de la decisión 31; el resto de la secuencia, incluida la pausa de Recurrentes mientras Planes hace su Plan y sus Tasks (29.10), no cambia. Siguen las demás condiciones y N-8: Planes es la única spec en implementación.<br>**Regla operativa:** la documentación de una spec está **activa** (se escribe, se revisa y sus PR avanzan) o **pausada** (su PR queda en borrador, sin commits ni revisiones, y conserva los gates ya mergeados); solo la activa cuenta para el límite. Secuencia: durante el gate, Planes está bloqueada por un gate externo y Recurrentes puede tener la documentación activa; al declarar MVP-1, Planes vuelve a documentación activa (Plan y Tasks) y Recurrentes se **pausa**; cuando se mergea el PR de Tasks de Planes, Recurrentes se reanuda; Recurrentes no se implementa hasta que Planes esté aceptada. **Los gates siguen siendo independientes:** cada uno es el merge de un PR documental de una sola spec, y pausar una spec no deshace ni salta ninguno de los suyos. Sustituye, en este punto, la regla de «una especificación a la vez» de la propuesta §6 |
| 28.19 | Prerrequisitos para ejercer 28.18 (F98-14; análisis §8.4) | **Ninguna spec empieza su documentación en paralelo con otra hasta que se cumplan los cuatro:**<br>1. esta decisión está registrada en §15.10;<br>2. la reconciliación normativa está **fusionada**: la nota del 25 de noviembre de 2026 de ADR-012 (§3.1 y su `[V]` 4), `AGENTS.md` 14b y `docs/BACKLOG_MVP2.md`, que van en el mismo PR que esta decisión. El resto de documentos de la tabla de reconciliación del análisis §8.4 no cambia;<br>3. está **verificado** cómo selecciona Spec Kit la spec activa y que los worktrees quedan aislados entre sí (ADR-012, `[V]` 4);<br>4. se cumplen las condiciones previas de Q18.<br>Los prerrequisitos 1 y 2 se cumplen con el merge de este PR. **Esta decisión no da por verificados el 3 ni el 4**: cada uno necesita su propia evidencia, registrada antes de abrir la documentación de Recurrentes |

**Lo que esta decisión no autoriza.** Ni código, ni migraciones, ni despliegues durante el gate de MVP-1 (spec 005; decisión 25.5), ni rebajar ningún criterio de aceptación, verificación humana o revisión adversarial. No abre ninguna spec, no asigna números y no escribe ningún ADR: los candidatos ADR-a a ADR-j del análisis §6 se escriben y se aceptan antes de la etapa Plan de la spec que los necesita (`AGENTS.md` 17). No cambia la spec 006 ni el alcance de MVP-1.

**Lo que no cambia.** DEC-R01 (presupuesto opcional, `null` ≠ 0), DEC-R17 (nunca «te alcanza», «puedes pagarlo» ni «es financieramente seguro» sin datos suficientes y una política de inferencia explícita). La restricción es sobre la **disponibilidad financiera o liquidez inferida**: ninguna spec presenta dinero como disponible en caja o en cuenta sin esa información y esa política, y tener cuentas con fecha de actualización es un prerrequisito que por sí solo no demuestra liquidez. No afecta al disponible presupuestario (lo que queda de un presupuesto, que DEC-R17 ya distingue del dinero bancario) ni a «Tu disponible» de una meta, que son los fondos registrados y no consumidos de su ledger (23.4). Siguen también DEC-G04 (`total_destinado_neto` nunca es «Total gastado» ni la cifra héroe, y el «total asignado» del presupuesto integral es otra cifra), las 22.8 y 22.9, la navegación de §15.3 y el contrato de ingreso privado de §7.3. Donde una spec posterior necesite ampliarlas, lo hace con el ADR que corresponda (análisis §3 y §6), no con esta decisión.

#### Decisión 29: Recurrentes y calendario, Clarify de la spec 007

Los fundadores respondieron el 25 de noviembre de 2026 las preguntas Q1–Q19 de la especificación 007 (`specs/007-recurrentes-calendario/spec.md`, «Clarifications», Session 2026-11-25), y ese mismo día confirmaron las siete decisiones D1–D7 que dejó la revisión adversarial del PR de la spec. El gestor transmitió su texto a la sesión de la spec. El PR de la spec (#101) se mergeó el 25 de noviembre de 2026 (`a2204ef`), tras cuatro rondas de revisión adversarial que cerraron F101-1 a F101-20, con GO definitivo y una precisión no bloqueante, F101-21, delegada a ADR-a (29.7). La spec se abrió con la documentación de Recurrentes autorizada durante el gate (28.17 a 28.19). **Esta decisión las registra.** La fila 29.11, añadida el 25 de noviembre de 2026 en el PR de reconciliación, registra además la aceptación de ADR-016 (ADR-a) y las decisiones P1–P7 de los fundadores. La fila 29.12, añadida el 26 de noviembre de 2026 de la misma forma, registra la aceptación de ADR-017 (ADR-b) y sus decisiones P1–P3. La fila 29.13, añadida el 26 de noviembre de 2026 de la misma forma, registra la aceptación de ADR-018 (ADR-d) y sus decisiones P1 y P2, y cierra la 29.8. La fila 29.14, añadida el 26 de noviembre de 2026 en un PR documental, registra la evaluación visual de los comps que hicieron los dos fundadores ese día: aprueba los comps, cierra Q15 en (b) y responde C-1 a C-8. Las filas 29.15 a 29.17, añadidas el 5 de diciembre de 2026 en un PR documental, registran la decisión de los fundadores sobre F143-11, el corte del PR A2 en tres PR y la puesta en producción de A1, con su desviación de orden. La fila 29.18, añadida el 8 de diciembre de 2026 en un PR documental, registra A2 en producción y las decisiones de los fundadores durante A2. La fila 29.19, añadida el 8 de diciembre de 2026 en un PR documental, registra B en producción, el defecto del borrado de cuenta corregido dentro de B2 y las decisiones de un fundador durante B. La fila 29.20, añadida el 9 de diciembre de 2026 en un PR documental, registra la solución de T093 en producción y su cierre. La fila 29.21, añadida el mismo día en el mismo PR, registra la aceptación de ADR-019. La fila 29.22, añadida el 9 de diciembre de 2026 en el PR documental de cierre de la spec (T121), registra el estado de la 007 con todo su código en producción, lo que sigue abierto y su aceptación con salvedades por los fundadores, condicionada al GO de ese PR. La spec es la fuente del detalle: esta decisión la cita y no la copia. Si las dos difieren, manda esta decisión (`AGENTS.md` §2) y la spec se corrige. **Nada de esto se implementa antes de declarar MVP-1** (spec 005) **ni antes de que Planes (spec 006) esté aceptada** (28.18, condición 6).

| # | Tema | Elección |
| --- | --- | --- |
| 29.1 | Respuestas Q1–Q19 | **Se aceptan las recomendaciones de la etapa Specify salvo Q4, Q6 y Q15, que cambian**, con precisiones en Q7, Q12, Q13, Q17 y Q18. El texto completo está en la tabla de la Session 2026-11-25 y en «Precisiones de los fundadores»; si difieren de la recomendación original («Contexto y opciones de cada pregunta»), manda la tabla. Además: no se reabre ninguna decisión anterior y no se incorpora nada del Presupuesto integral, Créditos, Patrimonio ni Flujo y liquidez. Las filas 29.2 a 29.4 recogen los tres cambios; esta fila no copia el resto |
| 29.2 | Confirmar y vincular (Q4, cambia) | **Confirmar: (c).** Un importe fijo se confirma en un toque con los datos de la versión de la instancia (F101-6), con la opción de abrir Anotar antes de guardar; un importe estimado o en rango va a Anotar. En ingresos, el toque único exige además certeza fija. Los ingresos condicionales, aunque su importe previsto sea conocido, y los de importe desconocido abren Anotar y exigen indicar el importe efectivamente recibido (F101-17; FR-012 y FR-021). **Vincular: (b).** Sugerido y confirmado por la persona, más búsqueda manual; nunca automático y solo con movimientos compatibles (F101-1). Las precisiones (ingresos, Gasto con meta y ADR-010, fecha prevista frente a fecha efectiva) están en la spec |
| 29.3 | Editar una recurrencia (Q6, cambia a (c)) | **La edición cambia solo las instancias futuras sin resolver** (previstas). Las pendientes conservan los datos y la versión que les correspondían; las confirmadas, omitidas y canceladas no cambian. ADR-a resuelve la identidad estable de las instancias y que una edición de frecuencia o fecha no genere duplicados. **Resuelto por ADR-016 (29.11):** una posición por periodo; dentro de una recurrencia se editan los datos, el día dentro de su periodo, N y la fecha final, y cambiar la unidad, el intervalo o el origen es el flujo «Cambiar frecuencia» (P2). **Excepción a esta fila, aprobada expresamente por los fundadores (P7):** una instancia cuya fecha y versión quedaron fijadas por una omisión las conserva para siempre, también si la omisión se deshace y aunque vuelva a estar prevista, y las ediciones posteriores no la cambian |
| 29.4 | Cifras de lo previsto (Q15) · ADR-b | **Cerrada en (b) el 26 de noviembre de 2026 (29.14):** «Q15(b): sí al total mensual de gastos previstos», con la variante **b2** de los comps (P-2): los importes fijos y los estimados por separado. Es un total mensual de **gastos previstos**, separado de ingresos y aportes programados y con un rótulo que dice exactamente qué incluye. Las condiciones están en la spec (precisión de Q15; FR-045 a FR-047). El tratamiento de estimados, rangos, estados y privacidad está en ADR-017 (29.12); con este cierre **entran en vigor P1(a), P2(a) y P3(a)**, sin cambiar el ADR. Registro original del 25 de noviembre de 2026: la fila quedó abierta hasta los comps, explorando (b) con (a), sin totales, como respaldo. **Veto de DEC-R17**, en cualquier caso: el total de previstos **no es liquidez ni disponibilidad**, y nunca se calculan a partir de él excedentes, disponibilidad financiera, capacidad de pago ni previsto frente a real (decisión 28, «Lo que no cambia») |
| 29.5 | Precisiones Q7, Q12, Q13, Q17 y Q18 | **Registradas tal como figuran en la spec** («Precisiones de los fundadores»). La regla de la colisión quincenal de Q7, que aquí era una propuesta del redactor para ADR-a, **la decidieron los fundadores en P1 (29.11)**: el primer día va del 1 al 15 y el segundo del 16 al 31. La precisión de Q18 sobre finalizar a mano se completa con P3 (29.11) |
| 29.6 | D1–D7 de la revisión F101 | **Confirmadas**, con precisiones en D3, D4 y D5 (spec, «Precisiones de la revisión F101», y la tabla «Estados y transiciones»):<br>- **D1** (F101-4), tal como se recomendó: la anulación **económica** del movimiento real devuelve la instancia a pendiente de resolución, con su fecha prevista y su versión, aunque su fecha no haya llegado;<br>- **D2** (F101-5), tal como se recomendó: confirmar o vincular antes de la fecha prevista solo si el hecho ya ocurrió (fecha efectiva hoy o anterior);<br>- **D3** (F101-8 i): se puede omitir anticipadamente una instancia futura con una acción explícita. Deshacer se rige por la precedencia de ADR-016 §6.4 (FR-017), conservando la fecha y la versión históricas (P7, 29.11);<br>- **D4** (F101-8 ii). **Precisión:** deshacer una omisión no reactiva una recurrencia finalizada a mano ni archivada, y lo cancelado sigue cancelado. Se distingue de la terminación automática, que conserva las obligaciones pendientes. Cuándo está disponible Deshacer se rige por la precedencia de ADR-016 §6.4 (FR-017);<br>- **D5** (F101-8 iv). **Precisiones:** pausar un compromiso de duración definida consume las posiciones del calendario original: las ocurrencias del periodo pausado no se generan, pero cuentan como posiciones del calendario original; la fecha final no se extiende y reanudar no las recupera; la pausa nunca cambia en silencio el número de ocurrencias; una ocurrencia consumida no equivale a una cuota pagada; omitir tampoco equivale a conservar una obligación pendiente; si la obligación sigue existiendo y no se ha pagado, se conserva como pendiente cuando corresponda; antes de pausar se explica el efecto sobre las próximas ocurrencias y la fecha final. ADR-016 resuelve la representación y la trazabilidad, sin amortización ni gestión de deuda: las posiciones consumidas no se materializan, y no hay recuperación manual excepcional en v1 (P4, 29.11);<br>- **D6** (F101-9), tal como se recomendó: eliminar con historia equivale a archivar la recurrencia y cancelar sus instancias sin resolver, tras ver y confirmar la lista;<br>- **D7** (F101-7), tal como se recomendó: la pausa automática de un aporte programado se dispara cuando la meta pasa **formalmente** a lograda o a archivada; llegar al 100 % no basta.<br>Los hallazgos F101-13 a F101-20 de las rondas 2 y 3 son correcciones directas de la spec, no decisiones: no reabren D1–D7 |
| 29.7 | Cuestiones para ADR-a, ADR-b y ADR-d | **Las fijan los ADR, no esta decisión.** La lista está en la spec: «Cuestiones que la tabla dejaba a ADR-a» (con la obligatoria de F101-19, también en FR-014a), FR-047 para ADR-b, y «Lo que hace falta para pasar a Plan», punto 3, para el alcance de los tres. **F101-21**, de la ronda 4 de la revisión, también iba a ADR-a: la precedencia de Deshacer una omisión cuando hubo varias pausas, con un caso de prueba con dos pausas, sin añadir estados ni transiciones a la tabla de la spec.<br>**Resueltas por ADR-016 (29.11):** todas las «Cuestiones que la tabla dejaba a ADR-a», incluidas F101-19 (P6) y F101-21 (ADR-016 §6.4), y la parte de la concurrencia entre confirmar un aporte y lograr o archivar la meta que toca a ADR-a (ADR-016 §10 y §14).<br>**Resuelto por ADR-017 (29.12):** lo que correspondía a ADR-b (FR-047).<br>**Resuelto por ADR-018 (29.13):** lo que correspondía a ADR-d, incluida su parte de esa concurrencia (F101-7, F101-16). Ninguna cuestión de esta fila queda pendiente, y la 29.8 queda cerrada (29.13) |
| 29.8 | Vincular un aporte histórico a una meta inactiva | **Cerrada el 26 de noviembre de 2026 por la 29.13:** sí, con P2(b) de ADR-018 (§6). Era una cuestión abierta, para ADR-d o para los fundadores: Si se puede vincular a una instancia un aporte histórico válido, registrado cuando la meta estaba activa, de una meta que ya no está activa. Crear o confirmar aportes nuevos en ella sigue prohibido (FR-034a; F101-16; 004, FR-040) |
| 29.9 | Nota para la etapa Plan | **No es un requisito nuevo.** La revisión sugiere una **prueba de equivalencia** para F101-2: un aporte manual de Ana y el mismo aporte confirmado desde su recurrencia privada son indistinguibles para Beto en vistas, exportación, errores y metadatos. Encaja en FR-092 y SC-003; el Plan decide su capa |
| 29.10 | Qué falta antes de Plan | Lo que la spec enumera en «Lo que hace falta para pasar a Plan». Los puntos 1, 2 y 4 están cumplidos: las respuestas, con esta decisión; D1–D7, el 25 de noviembre de 2026; y la revisión del PR #101, con su merge. ADR-a está hecho: ADR-016 aceptado (29.11). ADR-b está hecho: ADR-017 aceptado (29.12). ADR-d está hecho: ADR-018 aceptado (29.13). Con eso están aceptados los tres ADR. El punto 5 también está cumplido: el **prompt de diseño** de la spec (FR-082; PR #113) y los **comps** (PR #114), aprobados por los fundadores el 26 de noviembre de 2026, con el **cierre de Q15 en (b)** (29.14). Falta:<br>- los **gates** de 28.17 y 28.18: durante el gate de MVP-1 solo se adelanta documentación (spec, ADR propuestos y diseño), y la documentación de esta spec se pausa mientras Planes hace su Plan y sus Tasks.<br>**Ninguna implementación** antes de declarar MVP-1 y de que Planes esté aceptada: Planes conserva la precedencia (N-8; 28.18) |
| 29.11 | ADR-016 (ADR-a), recurrencias e instancias previstas, y las decisiones P1–P7 | **Aceptado** el 25 de noviembre de 2026 (PR #103, GO de la revisión adversarial F103). Los fundadores aprobaron ese día P1–P7 con las opciones recomendadas y estas precisiones:<br>- **P1**, quincenal: «días del 1 al 15 y del 16 al 31»;<br>- **P2**, qué se puede editar: «opción A, edición restringida y flujo atómico e idempotente de Cambiar frecuencia […], incluyendo la cancelación explícita de las pendientes que no se trasladan». Cambiar la unidad, el intervalo o el origen exige ese flujo;<br>- **P3**, previstas al finalizar a mano o eliminar con historia: «cancelación de todas las futuras en compromisos finitos y cese de generación en recurrencias sin fin»;<br>- **P4**: «sin recuperación manual excepcional en v1»;<br>- **P5**: «las pendientes legítimas que permanezcan o reaparezcan tras el archivo o la finalización siguen visibles y son resolubles sin reactivar la recurrencia. Esto no recupera las instancias canceladas durante la finalización»;<br>- **P6**, F101-19: «opción C, coexistencia». Se acepta expresamente el riesgo de duplicación semántica entre obligaciones independientes de distintos contextos, y la excepción contextual tras Deshacer Mover a Pareja (la instancia compartida vinculada al reemplazo vuelve a pendiente). No hay deduplicación entre contextos ni ningún aviso que revele programaciones privadas;<br>- **P7**, qué recupera Deshacer una omisión: «opción A». Una instancia conserva permanentemente la fecha y la versión fijadas, incluso después de deshacer una omisión y ante ediciones posteriores. **Es una excepción a Q6 (29.3), aprobada expresamente.**<br>La spec 007 está reconciliada con ellas («Session 2026-11-25 · ADR-016»). No se amplía el alcance, no se añaden mecanismos y no se inicia ninguna implementación. En el momento de aceptar ADR-016, Q15 (29.4) y la 29.8 seguían abiertas. ADR-b y ADR-d seguían pendientes (29.10). ADR-b se acepta en la 29.12 y ADR-d en la 29.13, que cierra la 29.8. Q15 se cierra en (b) en la 29.14. |
| 29.12 | ADR-017 (ADR-b), importes previstos y tratamiento del total de gastos previstos, y sus decisiones P1–P3 | **Aceptado** el 26 de noviembre de 2026 (PR #106, GO de la revisión adversarial F106). Fija los importes previstos (§1 y §2), que ninguna cifra mezcla lo previsto con lo real (§3) y el tratamiento del total **si Q15 se cierra en (b)** (§4 a §6). Los fundadores aprobaron ese día las opciones recomendadas:<br>- **P1(a)**: «el total mensual incluye exclusivamente los gastos previstos y pendientes de confirmar, incluidas las reaperturas por D1 y la excepción contextual de P6.»<br>- **P2(a)**: «en Yo se muestran únicamente los gastos privados previstos propios. Los gastos compartidos se muestran exclusivamente en Nosotros.»<br>- **P3(a)**: «el total se muestra únicamente en Recurrentes y su calendario. Inicio conserva las métricas reales y el aviso «Por confirmar», sin incorporar importes previstos.»<br>«Las tres decisiones quedan condicionadas a que Q15 se cierre en (b) tras revisar y aprobar los comps.» En ese momento **Q15 (29.4) seguía abierta**: «Si el total no puede comunicarse de manera clara, mantenemos (a), sin totales, como respaldo.» Se cerró en (b) el 26 de noviembre de 2026 (29.14), y con eso P1(a), P2(a) y P3(a) entraron en vigor. La spec 007 está reconciliada («Session 2026-11-26 · ADR-017»). No se reabría ADR-016, y en ese momento no se resolvían ADR-d ni la 29.8, que se resuelven después, en la 29.13. No se autorizan todavía el Plan ni la implementación; se mantienen la precedencia de Planes y las restricciones de N-8 (28.18) |
| 29.13 | ADR-018 (ADR-d), aportes programados, y sus decisiones P1 y P2 | **Aceptado** el 26 de noviembre de 2026 (PR #110, GO de la revisión adversarial F110). Fija la confirmación y la privacidad de los aportes programados, la pausa por meta inactiva (derivada de la historia de estados de la meta, sin que Metas toque recurrencias) y la concurrencia con lograr y archivar. ADR-010, los estados y transiciones de Metas y las funciones de MVP-1 no cambian. Los fundadores aprobaron ese día:<br>- **P1(a)**: «Los aportes programados tendrán exclusivamente un importe fijo. No se admiten rangos ni importes desconocidos. La aportante podrá modificar el importe efectivo mediante el borrador antes de confirmar, conforme a ADR-016.»<br>- **P2(b)**: «Se permite vincular un aporte histórico válido y no anulado a su instancia programada aunque la meta esté lograda o archivada, siempre que corresponda a la misma meta y a la misma aportante y cumpla todas las condiciones de ADR-016 §7.4.» «El vínculo no crea un aporte nuevo, no modifica saldos, no mueve fondos y no reactiva la meta ni la recurrencia.» «Crear o confirmar aportes nuevos en una meta inactiva sigue prohibido.»<br>**Cierra la 29.8** con P2(b). La spec 007 está reconciliada («Session 2026-11-26 · ADR-018»). ADR-016 y ADR-017 llevan notas fechadas que remiten a ADR-018 y a esta fila, sin cambiar sus decisiones: ADR-016 en su tabla de cuestiones delegadas, §6.2, §10, §11, §14, `[V]` P9, Consecuencias, «Decisiones de los fundadores» y su tabla de reconciliación; ADR-017 en §1, Consecuencias y «Decisiones de los fundadores». En ese momento Q15 (29.4) seguía abierta; se cerró en (b) en la 29.14. No se autorizan todavía el Plan ni la implementación; se mantienen la precedencia de Planes, los gates independientes y las restricciones de N-8 (28.18) |
| 29.14 | Comps de Recurrentes, Q15 y las cuestiones C-1 a C-8 | **Comps aprobados** el 26 de noviembre de 2026: «Juntia DS v1 - 11a Recurrentes 07-1-07-7» y «11b Recurrentes 07-8-07-15», del proyecto de Claude Design `caabf357-a0df-4048-886f-8c46c8979c5a`, con el GO de la revisión adversarial F114 (PR #114) y las capturas en `specs/007-recurrentes-calendario/comps/`. Los dos fundadores hicieron la evaluación visual ese día y el gestor transmitió su texto, que va literal debajo de esta tabla. Lo que decide:<br>- **Q15 se cierra en (b)** (29.4), con la variante **b2** (P-2): los importes fijos y los estimados por separado, una sola variante para todos y sin configuración. **Entran en vigor P1(a), P2(a) y P3(a) de ADR-017** (29.12), sin cambiar el ADR;<br>- **P-1 a P-14** quedan decididas. P-4 cierra **Q2**: los nombres propuestos se aprueban y entran en `docs/GLOSSARY.md`;<br>- **C-1 a C-8** quedan respondidas. C-1: Inicio lleva a Por confirmar, y desde Inicio no se confirma ni se muestran importes previstos. C-3: «Deshacer» durante 6 s solo después de confirmar, no después de vincular; es la anulación económica del movimiento creado, con el contrato que le corresponde (ADR-007; en aportes, ADR-010 y la 22.13), y la instancia vuelve a Por confirmar por D1. C-5: «7 de 24» como forma neutra. C-7: sin badge en la pestaña Plan. C-8: aviso previo con el número exacto, sin límite;<br>- **las `[V]` siguen abiertas**.<br>El detalle está en `specs/007-recurrentes-calendario/design-comps.md`, y la spec 007 está reconciliada («Session 2026-11-26 · Comps»). **Quedan para el Plan**, sin cambiar ADR-016 ni ADR-018: cómo cumple el Deshacer de C-3 las autorizaciones y la concurrencia de cada anulación; dónde se guarda el descarte de C-4 sin revelar programaciones privadas; y cómo se cuenta C-8 sin materializar instancias. Si alguna de las tres exigiera cambiar un contrato aceptado, irá a un ADR antes del Plan. No se autorizan el Plan, las Tasks ni la implementación; se mantienen la precedencia de MVP-1 y de Planes y las restricciones de N-8 (28.18) |
| 29.15 | «Cambiar frecuencia» con destino de una sola vez (F143-11) | **Decidida por los fundadores el 4 de diciembre de 2026**, durante la revisión adversarial del PR A1 (#143). Respuesta literal: «Ocultar y rechazar (Recomendado)». Cuando N′ ≥ 2, la opción de destino «una sola vez» (`once`) **no se ofrece en la interfaz** (PR A2, T056) y el servidor la **rechaza** con `JT407`, que ya está en producción con A1. La misma revisión fijó un contrato sin decisión nueva (F143-12): en una regla finita, el N explícito de la regla sucesora no puede ser menor que el N′ que calcula el servidor; reducir las obligaciones es cosa de Editar. No cambia ADR-016 |
| 29.16 | El PR A2 se parte en tres PR | **Decidida por los fundadores el 5 de diciembre de 2026.** La sesión de A2 estimó 8.000–10.000 líneas para los 11 comps de A2, frente a unas 2.900 del PR de Planes (#130). Respuesta literal a la pregunta del gestor: «Tres PR (Recomendado)». Quedan **A2a** (reglas: crear, lista, detalle, Nosotros y los formularios de ingreso y aporte), **A2b** (instancias: confirmar, vincular, omitir y Actividad) y **A2c** (ciclo de vida: pausar, finalizar y reanudar el aporte). Cada uno se apila sobre el anterior, sin migraciones, con su propia revisión adversarial y su gate; B se apila sobre A2c. La asignación de tareas la registra `tasks.md` en el PR A2a. Rige F142-9: ningún PR muestra entradas a funciones que llegan después, y el copy aprobado que promete algo posterior se recorta en A2a sin texto nuevo y vuelve completo en A2b o A2c. El merge de cada uno sigue dependiendo de A1.2 (T050). Si A2a se fusiona sola o espera a A2b lo decidirán los fundadores con el PR A2a delante, que describe sus efectos visibles (por ejemplo, «Cambiar frecuencia» cancela las instancias por confirmar sin poder confirmarlas antes) |
| 29.17 | A1 en producción y su desviación de orden | El PR A1 (#143) obtuvo el GO de la revisión adversarial sobre `45be595` (ronda 9) y su gate completo en verde sobre ese mismo HEAD ([run 47453784994](https://github.com/flashwp3-ctrl/juntia/actions/runs/47453784994)), que cierra T048. Se fusionó el 5 de diciembre de 2026 a las 00:46 UTC (`5e9fd44`), **antes** de A1.1. **Desviación de R15**, que pide aplicar las migraciones antes del merge. El despliegue de Vercel terminó a las 00:47 UTC. Las pantallas de Recurrentes no estaban expuestas, pero **la exportación sí dependía de A1**: `/api/export` → `src/lib/db/export.ts` → `src/lib/db/export-recurrences.ts`, que lee `recurring_rules_overview`, `recurring_link_history` y `recurring_occurrences_between`, objetos de la migración 3. Hubo, por tanto, una **ventana posible de incompatibilidad** en la exportación desde el despliegue hasta la migración 3 (aplicada antes de la 01:24 UTC). No hay evidencia de un incidente ni registros disponibles para confirmarlo o descartarlo. El comentario del gestor tras la migración 1 afirmó lo contrario («ningún código… llama a objetos de A1»); era **incorrecto**, y se corrige en el PR #143. A1.1 (T049) se ejecutó después: la comprobación de solo lectura (sin datos reales: «no hay copia, lo esperado», 32.4) **solo antes de la migración 1**, no antes de la 2 ni de la 3 (limitación declarada, no reconstruida; una consulta de solo lectura **posterior**, del 5 de diciembre, encontró 2 cuentas y 7 movimientos, ninguno posterior al 21 de noviembre, y ninguna meta, presupuesto, plan ni recurrencia); el «sí» de un fundador antes de **cada** una de las tres migraciones; la verificación de cada estado intermedio (F142-6); y, tras la tercera, un inventario de catálogo de 72 filas **idéntico** al de `juntia-dev`. La evidencia está en los comentarios del PR #143. **Ratificación:** a la pregunta del gestor, con esa ventana y la corrección delante, los fundadores respondieron el 5 de diciembre de 2026, literal: «Ratificar (Recomendado)». El despliegue con el orden invertido queda ratificado como **excepción histórica exclusiva de A1**; no sienta precedente. **Pendiente para cerrar A1.2 (T050):** la prueba de exportación en producción con la cuenta de un fundador, que comprueba también la ruta que dependía de A1, y `closure.sql` en solo lectura. Hasta entonces sigue la guardia operativa (sin borrado administrativo de cuentas). Para los PR siguientes con migraciones (B y C), las migraciones se aplican **antes** del merge, como pide R15 |
| 29.18 | A2 en producción y las decisiones de los fundadores durante A2 | **A2a** (#147, `81e211d`, 5 dic 2026), **A2b** (#155, `87a8088`, 6 dic), la corrección del reparto **#158** (`9f7b175`, 7 dic; F157-1 y F158-1) y **A2c** (#157, `cf23dcb`, 8 dic) están en `main` y en producción, cada uno con el GO de la revisión adversarial y el gate completo sobre el mismo HEAD. Ninguno tiene migraciones. Los HEAD, los runs y el reparto de tareas están en `specs/007-recurrentes-calendario/tasks.md`, «Cierre de A2». **Decisiones de los fundadores**, sin cambiar ADR-016, ADR-017 ni ADR-018:<br>- **A2a se fusiona sola** (5 dic 2026, literal: «Fusionar A2a sola»), conociendo su efecto: hasta A2b, «Cambiar frecuencia» cancelaba las por confirmar sin poder confirmarlas antes. GPT había recomendado esperar a A2b. Resuelve lo que la 29.16 dejaba para el PR A2a;<br>- **T080 de A2a** (5 dic): verificación visual aprobada, y las dos diferencias funcionales con el comp 07·5 se agregan, sin copy nuevo;<br>- **«Pagar con una meta» (07·8e) va en A2c** (Alejandro, 6 dic, literal: «Sí, va en A2c»), con el mecanismo existente de Gasto con meta, sin tocar Metas;<br>- **T079 de A2b y de A2c con una corrida dirigida en `juntia-dev`**, una vez por PR, con el candado y como máximo 2 workers (P5): la de A2b usó 2 workers y la de A2c, 1 (Alejandro, 6 dic, literal: «Corrida en juntia-dev»). Su salida no es evidencia de CI;<br>- **T080 de A2b**: Alejandro aprobó las 52 capturas (6 dic, literal: «creo q acabo vi las imagenes y als veo bien»). **T080 de A2c**: Alejandro aprobó las 36 capturas (literal: «Las vi, juntia-dev sí»).<br>**F158-1 no es una decisión de los fundadores**, sino una corrección de la revisión adversarial: con una regla que reparte por importe y otro importe al confirmar, la persona elige el reparto (50/50 o Porcentaje) en lugar de pasar a 50/50 en silencio.<br>**A1.2 (T050) y la guardia operativa**, en tres partes separadas:<br>- **(a) Comprobaciones técnicas reportadas por el gestor:** según las descripciones de #147 y #155, el 5 de diciembre la prueba de exportación en producción con la cuenta de un fundador salió completa y `closure.sql` corrió en solo lectura, sin parada. Era lo que la 29.17 dejaba pendiente;<br>- **(b) Verificación independiente de esas comprobaciones:** no existe;<br>- **(c) Levantamiento formal de la guardia:** no existe.<br>**T050 sigue abierta y la guardia operativa sigue activa.**<br>**#149 y R15: sin evidencia registrada del orden en producción.** #149 añadió la migración `20261205120000_recurring_split_percents_null`. No hay registro comprobado de si se aplicó en producción antes o después del merge; solo consta que `juntia-dev` la tenía aplicada antes del GO y del merge. Esta fila no afirma una desviación ni ratifica una excepción.<br>**Abierto para el cierre de la spec:** T019 (`SQLSTATE 57014` en la exportación), pendiente de diagnóstico, no bloqueante, ligado a T121 y sin subir los timeouts; y el CLS = 0 con el skeleton, que pasa al PR B. **Para el PR B:** sin optimizaciones nuevas y sin Atajos en el calendario; Q15 sigue cerrada en (b), con b2 (29.4 y 29.14) |
| 29.19 | B en producción, el defecto del borrado corregido en B2 y las decisiones de un fundador durante B | **B1 · avisos** (#160, `4d2a7ba`, 8 dic 2026) y **B2 · calendario** (#161, `413f3fa`, 8 dic 2026) están en `main` y en producción. Los HEAD, los runs, las rondas y la evidencia están en `specs/007-recurrentes-calendario/tasks.md`, «Cierre de B». Sin cambiar ADR-016, ADR-017 ni ADR-018:<br>- **B1:** GO técnico definitivo de la revisión adversarial sobre `c7c943e` (ronda 3) y gate completo sobre ese HEAD ([run 48112454321](https://github.com/flashwp3-ctrl/juntia/actions/runs/48112454321)). La migración `20261208120000_home_dismissals.sql` se aplicó en producción **antes** del merge, como pide R15, con el «sí» de un fundador: es la etiqueta `db-prod-2026-12-08` (T098). Su inventario previo encontró `20261205120000` (#149) aplicada: eso dice que está presente, no en qué orden respecto de su merge (29.18);<br>- **T096 de B1:** Alejandro aprobó las 36 capturas (literal: «Las apruebo»). La colocación del módulo de Inicio a 1440 px, debajo del héroe y no a su derecha como en el comp 07·7g, es una **desviación visual aceptada** (literal: «Lo acepto»);<br>- **B2:** GO técnico definitivo sobre `5d2f078` y gate completo sobre ese HEAD ([run 48178293556](https://github.com/flashwp3-ctrl/juntia/actions/runs/48178293556)). Sin migración; el despliegue de Vercel quedó en success. Dos rondas: la 1, NO-GO acotado con F161-1 (la condición según la versión de la instancia), F161-2 (el esqueleto obsoleto) y F161-3 (la evidencia de privacidad); la 2, GO;<br>- **T096 de B2:** Alejandro aprobó las 8 capturas del calendario (literal: «Las apruebo»).<br>**Defecto del borrado de cuenta, encontrado en B2 y corregido dentro de B2** (Alejandro, 8 dic 2026, literal: «Dentro de B2»). Faltaban guardas `is not null` en el cierre de `scripts/account-deletion/scope.sql`: el caso de `recurring_occurrence_links` viene del PR A de la 007 (`9d90a41`), y el de `goal_ledger_entries` estaba latente desde P0-4 de la 005 (`12ba8ee`). Fallaba cerrado, sin borrar nada. El arreglo **no autoriza** borrados en producción ni levantar la guardia operativa.<br>**Sesión única de B2 en `juntia-dev`** (8 dic 2026), autorizada por Alejandro (literal: «autorizo de una vez»): la siembra D-8 cuadró tabla por tabla; T095 pasó; la limpieza llegó a `verified` y dejó 0 filas, después de que la primera corrida se detuviera por el defecto, sin borrar nada. Su salida no es evidencia de CI.<br>**T093 se acepta solo como medición de laboratorio SQL**, no como p75 ni como validación del navegador. Con D-8, en Yo: `home_pending_module` 5,90 s, `recurring_pending_counts` 5,83 s, una página de «Por confirmar» 4,64 s, el calendario de dos meses 0,54 s, el total del mes 0,29 s y `dismiss_home_pending` 12,2 s con 964 entradas; en Nosotros, por el mismo orden, 1,18 s, 1,18 s, 1,19 s, 0,13 s y 0,08 s. **Queda pendiente de diagnóstico** el coste con D-8 de `home_pending_module`, `recurring_pending_counts`, `recurring_pending` y `dismiss_home_pending`.<br>**Aprobación de un fundador:** Alejandro aprobó el 8 de diciembre de 2026 (literal: «Sí, después de B2») un **PR independiente de diagnóstico y rendimiento** de T093, después de B2 y antes del cierre de la 007. Empieza por el diagnóstico y no compromete ninguna solución de arquitectura. La revisión adversarial prohibió, como sustituto del diagnóstico, cambiar presupuestos, introducir topes funcionales, subir timeouts y ampliar la caché.<br>**Pendientes separados, a corregir antes del cierre de la 007:** la condición histórica por versión en el detalle (`src/features/recurrences/load.ts`) y en «Por confirmar» (`pending-model.ts`), con el mismo patrón que F161-1.<br>**Sigue abierto:** T099, porque **la guardia operativa sigue activa**; T093, con la medición de laboratorio SQL hecha y aceptada, por el diagnóstico y la validación del rendimiento de la aplicación; T050 (A1.2), como en la 29.18; T019 (`SQLSTATE 57014`), pendiente no bloqueante ligado a T121; y el tramo de CLS de T117, después de B.2 |
| 29.20 | La solución de T093 en producción | **T093 se cierra el 9 de diciembre de 2026.** El diagnóstico (#163, merge `e254f42`) encontró la causa: `eff2`, dentro de `recurring_occurrences_between`, se ejecutaba como lado interior de un *nested loop* y recorría `transactions` con su RLS una vez por fila. La solución O1 (#164) materializa `eff2` (`20261209120000_recurring_between_eff2.sql`), sin cambiar la firma, el contrato, la RLS ni los permisos, y **sin ADR**, como fijó la revisión. Con D-8 en `juntia-dev`, el módulo de Inicio en Yo baja de 5 975 a 146 ms y el descarte de 12 767 a 492 ms; la app, en laboratorio y con el contexto verificado, sale entre 0,75 y 2,3 s por pantalla, con CLS = 0 (redondeado). GO técnico definitivo sobre `b2f8325`, gate completo sobre ese HEAD ([run 48326829815](https://github.com/flashwp3-ctrl/juntia/actions/runs/48326829815)). R15 en producción, **antes** del merge y con el «sí» de Alejandro antes de cada escritura: solo esa migración, etiqueta `db-prod-2026-12-09` → `b2f8325`, y la definición desplegada difiere de la anterior solo en `eff2 AS MATERIALIZED`, con dueño, permisos y dependencias iguales. Sin copia de datos: la comprobación previa de 002-T097 (R15; 32.4) se redujo a recuentos de solo lectura, y se declara como limitación; la hora exacta de la aplicación no quedó registrada; consta solo que fue antes del merge de #164, a las 15:14:54 UTC (`t093-diagnostico.md` §7.10). **Alejandro ratificó esta desviación de R15 solo para #164** el 9 de diciembre de 2026 (literal: «La ratifico solo para #164 (Recomendado)»). **No es precedente:** el PR C hace R15 completo, y no se repite nada en producción. El GO documental de GPT no certifica el cumplimiento íntegro de R15. **O1 está aplicada en producción y verificada; la medida que cuenta es la de D-8 en `juntia-dev`, porque la de producción (0 reglas) no es representativa.** Alejandro aceptó cerrar T093 así el 9 de diciembre de 2026 (literal: «Sí, cerrarla así (Recomendado)»). Merge de #164 en `b3018fa`. Las condiciones históricas por versión de la 29.19 (`load.ts` y `pending-model.ts`) se corrigieron en #164. Detalle en `specs/007-recurrentes-calendario/tasks.md` (T093) y en `t093-diagnostico.md` §7. **Sigue abierto, como en la 29.19:** T099 (**la guardia operativa sigue activa**), T050, T019, y T117: ni el p75 de campo ni su tramo de CLS los cubre esta medición |
| 29.21 | ADR-019, Atajos de captura | **Aceptado** el 9 de diciembre de 2026 (007-T101; PR #166), tras el GO documental definitivo de GPT sobre `c0c6855`. Literal de Alejandro: «Acepto el ADR-019 (Recomendado)». La aceptación confirma sus respuestas P1–P7 del mismo día, recogidas en el ADR («Decisiones de un fundador»). Era la condición de D5 para que empiece el PR C. El ADR es la fuente del detalle: esta fila lo cita y no lo copia |
| 29.22 | La 007 en producción, lo que sigue abierto y su aceptación con salvedades | **Todo el código de la 007 está en `main` y en producción** desde el 9 de diciembre de 2026: A1 (#143), A2a (#147), #149, A2b (#155), #158, A2c (#157), B1 (#160), B2 (#161), #163, #164 y C (#167), más los documentales #162 y #166 (#165 es el lote de UX de la 006, no de la 007); los HEAD aprobados, los gates y los merges de cada uno están en `specs/007-recurrentes-calendario/evidence.md`, sección 1. **C · Atajos (#167):** GO de GPT sobre `0abb6c1`. **La excepción de gate** que Alejandro había autorizado (007-T114; literal: «Sí, autorizo la excepción (Recomendado)»), que daba por bueno el gate en verde de `a40914b` mientras la diferencia fuera solo `.md`, **se usó para T115**: la migración se aplicó desde `0abb6c1`, que no tenía gate propio. **Para el merge ya no hizo falta:** el gate completo corrió sobre el HEAD final y exacto, `fec6adb` ([run 48412583998](https://github.com/flashwp3-ctrl/juntia/actions/runs/48412583998)), de 21:44:47Z a 21:51:18Z, en verde. No es una desviación nueva ni pide otra ratificación: vale solo para #167 y no es precedente. R15 se cumplió íntegro; la excepción solo decide qué gate acredita el HEAD de la migración. flashwp3-ctrl lo fusionó a las 21:57:03Z: `0a5ff14`, con padres `4826dd7` y `fec6adb` y el árbol idéntico al de `fec6adb`; Vercel en success (007-T116).<br>**Migraciones en producción y sus etiquetas:** las tres de A1 y la de #149 en `db-prod-2026-12-05` (A1, después del merge, ratificado en la 29.17; #149, sin evidencia del orden, 29.18); `home_dismissals` en `db-prod-2026-12-08`, antes del merge (T098); `recurring_between_eff2` en `db-prod-2026-12-09`, antes del merge (29.20); y `capture_presets` en `db-prod-2026-12-09-atajos`, de 21:39:27Z a 21:39:39Z, **antes** del merge y con R15 completo (T115). En las aplicaciones con registro (todas menos #149), sin datos reales: «no hay copia, lo esperado» (32.4), con las limitaciones de la 29.17 y la 29.20.<br>**Las guardias de B y de C se levantaron** el 9 de diciembre de 2026, cada una con el cierre de `scope.sql` en producción, en solo lectura (`begin`/`rollback`) y sin paradas: la de B en 007-T099, con el `scope.sql` de `4826dd7`, anterior a C (literal de Alejandro: «Sí, levantarla (Recomendado)»); la de C en 007-T116, con el `scope.sql` de `0a5ff14`, que ya incluye `capture_presets`, a las 22:34:08Z (literal: «Sí, vincula y córrelo (Recomendado)»). **El borrado administrativo de cuentas sigue suspendido por T050**, la guardia de A1.<br>**Sigue abierto, sin darlo por superado** (detalle, responsable y bloqueo en `specs/007-recurrentes-calendario/evidence.md`, sección 7):<br>- **T050:** la guardia operativa de A1: falta la verificación independiente de la exportación y de `closure.sql`, y el levantamiento formal (los cierres de solo lectura del 9 de diciembre podrían servir de insumo, sin decidirlo aquí); mantiene suspendido el borrado administrativo de cuentas;<br>- **T019:** el `SQLSTATE 57014` de la exportación, sin diagnosticar, no bloqueante según la revisión, sin subir los timeouts; es la salvedad de SC-003;<br>- **los pendientes expresos de la excepción de la aceptación**, sin hacer: **T117** (el tramo de CLS del laboratorio; el gestor), **T118** (la parte humana de SC-004; un fundador), **T119** (SC-005; los dos fundadores) y **T120** (el gasto habitual sin atajo, US-12; un fundador);<br>- **el p75 de campo**, que ni T093 ni T117 miden: pasa a MVP-2 (24.5) y no bloquea la aceptación;<br>- **el nivel B:** la revalidación de SC-005 con datos reales (32.5) y la validación combinada de Inicio, con un plan en curso, «Por confirmar» y metas a la vez;<br>- **una mejora no bloqueante:** que el ensayo de restauración cubra la auditoría de un atajo borrado (ADR-019 §10);<br>- **el backlog de UX aceptado en #165:** M3 (`rememberOrigin` con la visita de otra meta) y el atrás desde las metas archivadas.<br>**Aceptación de los fundadores: la 007 queda aceptada con salvedades el 9 de diciembre de 2026, efectiva con el GO documental definitivo de GPT sobre `2047378`, el HEAD del PR de cierre (#168; 007-T121).** Literal de Alejandro: «Aceptar ya con excepción». Es la **excepción expresa** que admite T121: SC-004, SC-005 y la parte de CLS de SC-008, y la adenda de C, se aceptan con T117–T120 como pendientes expresos, que no se dan por superados; SC-003 pasa con la salvedad de T019. La tabla de SC-001 a SC-008 y la adenda de C están en `evidence.md`, secciones 6 y 9. **Lo siguiente es el Presupuesto integral v1** (Alejandro, 9 de diciembre de 2026, literal: «Presupuesto integral v1») |

**Texto de los fundadores (29.14), literal:**

> Estamos de acuerdo con las recomendaciones, con las siguientes precisiones:
>
> Q15 y propuestas P-1 a P-14
>
> * Q15(b): sí al total mensual de gastos previstos.
> * P-2: b2, con los importes fijos y estimados separados. Una sola variante para todos, sin configuración adicional.
> * P-3: aprobamos el rótulo y la nota.
> * P-4 / Q2: aprobamos los nombres propuestos.
> * P-5: importe desconocido, nunca $0.
> * P-6: lista ancha con panel en escritorio.
> * P-7 a P-11: aprobados tal como están en los comps.
> * P-12: variante base, mantener Metas intacta.
> * P-13: importe vacío con el rango como ayuda.
> * P-14: Deshacer durante 6 segundos, conforme a C-3.
>
> C-1 a C-8
>
> * C-1: Inicio lleva a Por confirmar. No se confirma directamente desde Inicio ni se muestran allí importes previstos.
> * C-2: mantener «Por confirmar» como estado y «sin confirmar» en el rótulo del total.
> * C-3: Deshacer durante 6 segundos después de confirmar, no después de vincular. Debe contemplar gastos, ingresos y aportes, respetando el contrato de anulación correspondiente, las autorizaciones y la concurrencia. La instancia vuelve a Por confirmar conforme a D1. No se elimina la auditoría ni se amplían permisos.
> * C-4: descarte individual hasta que otra instancia autorizada del contexto correspondiente pase a Por confirmar. No puede revelar indirectamente programaciones privadas de la otra persona.
> * C-5: «7 de 24» como forma neutra.
> * C-6: mantener Metas intacta.
> * C-7: descartamos el badge en la pestaña Plan.
> * C-8: aviso previo con el número exacto de instancias pendientes, sin límite funcional arbitrario. Se conserva el modelo de cálculo de ADR-016, sin crear movimientos reales ni materializar instancias innecesariamente.
>
> Mantener abiertas todas las verificaciones [V].
>
> Registrar las decisiones en un PR exclusivamente documental, reconciliando la spec, el maestro, GLOSSARY, design-comps y los demás documentos que corresponda. No modificar ADR aceptados fuera de su procedimiento.
>
> No iniciar Plan, Tasks ni implementación. Se mantiene la precedencia de MVP-1, Planes y N-8.
>
> Enviar el nuevo PR a revisión adversarial independiente antes de fusionarlo.

**Lo que esta decisión no autoriza.** Ni código, ni migraciones, ni despliegues (28.17; decisión 25.5). La decisión 29, en su registro original de Clarify, no aceptaba ningún ADR. La ampliación 29.11 registra la aceptación de ADR-016 y las decisiones P1–P7. La ampliación 29.12 registra la aceptación de ADR-017 y sus decisiones P1–P3, **condicionadas a que Q15 se cierre en (b)**. La ampliación 29.13 registra la aceptación de ADR-018 y sus decisiones P1 y P2, y cierra la 29.8. Ninguna de las tres cerraba Q15. La ampliación 29.14 registra la aprobación de los comps: cierra Q15 en (b), con lo que entran en vigor P1–P3 de ADR-017, decide P-1 a P-14 y responde C-1 a C-8; los nombres aprobados entran en `docs/GLOSSARY.md` (Q2). Ninguna de las cuatro autoriza el Plan, las Tasks ni la implementación, cambia un ADR aceptado o cierra una verificación `[V]`, y no convierten en decisión ninguna otra propuesta pendiente.

**Lo que no cambia.** Todo lo de la decisión 28, «Lo que no cambia», en especial DEC-R17 y DEC-R01. Tampoco la spec 006 ni la decisión 27, ni ADR-001, ADR-003, ADR-010 y ADR-015, ni los estados de Metas (spec 007, «Assumptions»), ni la navegación de §15.3: Recurrentes es una ruta hija de Plan (28.8).

#### Decisión 30: cierre de MVP-1, corrección de C-1 a C-7 y aceptación técnica separada de la validación por uso real

Los fundadores la tomaron el 25 de noviembre de 2026 sobre el informe de la **corrida completa de MVP-1** que **delegaron en un agente**: dos cuentas ficticias que forman pareja, Ana y Beto, en `juntia-dev` y con datos ficticios (`specs/005-gate-mvp-1/corrida-completa.md`, **PR #104**, mergeado en `ea18bce` con GO definitivo de la revisión adversarial). La corrida dio 143 filas: 120 PASS, 7 FAIL, 4 BLOQUEADO y 12 NO PROBADO. No detectó errores aritméticos ni fugas de datos privados en lo comprobado. Los siete FAIL son los defectos de presentación o copy **C-1 a C-7**, y además dejó las sugerencias **S-1 a S-8**. El gestor transmitió el texto de los fundadores, que se reproduce literalmente:

> Decisiones de los fundadores — cierre de MVP-1:
>
> 1. Defectos C-1 a C-7
>
> Autorizamos corregir los siete defectos antes de declarar MVP-1, mediante una excepción expresa y acotada a la congelación actual.
> - C-1: si cambia la dirección de la deuda, no mostrar el saldo anterior tachado bajo la dirección nueva.
> - C-2: Inicio en Yo conserva el consumo personal completo (privados más la parte compartida). Actividad en Yo conserva exclusivamente los movimientos privados y su encabezado debe identificar inequívocamente que muestra gastos privados. No se modifican cálculos, consultas, permisos ni filtros para resolver esta inconsistencia.
> - C-3: el estado mostrado debe reflejar la financiación efectivamente aplicada, conservando el historial autorizado de solicitudes.
> - C-4 y C-5: corregir los textos.
> - C-6: mostrar inequívocamente que la solicitud fue cancelada.
> - C-7: no presentar una aprobación sin fondos suficientes como viable. Mostrar el mensaje específico establecido en la spec y mantener intactas las validaciones del servidor.
> S-1 a S-8 quedan registrados como pendientes de valoración futura. No forman parte de esta autorización.
>
> 2. Modificación del gate de MVP-1
>
> Separamos la aceptación técnica de MVP-1 de la validación mediante siete días consecutivos de uso real.
>
> El periodo de uso real se aplaza hasta disponer de Planes y las funcionalidades de planificación financiera que los fundadores necesitan para utilizar Juntia con sus propios datos. No se elimina dicha validación: su nuevo momento de ejecución deberá quedar registrado explícitamente.
>
> Se mantienen las demás verificaciones técnicas, de dispositivo, accesibilidad, seguridad, privacidad, restauración y aprobación humana.
>
> 3. Procedimiento
>
> Prepara primero un PR exclusivamente documental que registre estas decisiones y reconcilie todas las referencias normativas afectadas, incluidas 24.10, 25.5 y 28.18.
>
> No comenzar las correcciones de código hasta que ese PR haya sido revisado, aprobado y fusionado.
>
> Después, preparar un PR acotado a C-1–C-7, con pruebas de regresión específicas y nueva evidencia. No ampliar el alcance, introducir funcionalidades adicionales, alterar las fórmulas financieras ni modificar el modelo de datos sin autorización expresa.
>
> El informe del PR #104 se conserva como evidencia histórica de la corrida original. No se reescriben sus FAIL como si nunca hubieran ocurrido.
>
> Mantener la precedencia de Planes, los gates independientes y las restricciones de N-8.

**Esta decisión los registra.** Si el texto literal y una fila difieren, manda el texto literal. Las filas 30.6 y 30.7 nacieron como **propuestas `[P]` del redactor** para los puntos que el texto dejaba abiertos. Los fundadores las **decidieron el 26 de noviembre de 2026**, con el texto literal que figura debajo de la tabla, en «Decisiones de los fundadores del 26 de noviembre de 2026 (30.6, 30.7 y FR-013)». Las dos filas dicen qué regía mientras eran propuestas, pero esa regla ya no aplica.

| # | Tema | Elección |
| --- | --- | --- |
| 30.1 | Informe del PR #104 | **Evidencia histórica de la corrida original.** Se conserva tal cual: sus FAIL no se reescriben ni se marcan como superados. La corrección de C-1 a C-7 se acredita con **evidencia nueva**, aparte, en el PR de 30.2. El informe decía que el registro del cambio del gate «queda pendiente en el maestro»: lo cumple esta decisión, sin editar el informe |
| 30.2 | Excepción a la congelación | **Expresa y acotada a siete correcciones de presentación y copy, C-1 a C-7.** La congelación vigente durante el gate de MVP-1 es: ni código, ni migraciones, ni despliegues (decisiones 28 y 29, «Lo que esta decisión no autoriza»; informe del PR #104, «Qué es»). La excepción cubre:<br>- **un PR de código acotado a C-1–C-7**, con pruebas de regresión específicas de cada defecto y evidencia nueva;<br>- **los pasos 4 a 6 del plan de la 005, sin cambios, sobre el candidato que incluye ese PR.** El paso 4 se ejecuta completo.<br>**Regla de parada:** si una corrección exige cambiar una consulta financiera, un permiso o una validación del servidor, la sesión se detiene y pide autorización expresa a los fundadores antes de seguir.<br>**No cubre**, en ninguna de las siete correcciones: migraciones ni cambios del modelo de datos; cambios de fórmulas financieras; cambios de cálculos, consultas, permisos, filtros ni validaciones del servidor (el texto literal los nombra en C-2 y C-7, y la prohibición vale para todas); funcionalidades nuevas; ni S-1 a S-8. Ampliarla exige una autorización expresa de los fundadores, registrada aquí. Fuera de ella, la congelación sigue igual. No se confunde con la congelación de despliegues del periodo de uso real (25.5), que es otra regla |
| 30.3 | Criterio de cada corrección | El del texto literal, defecto por defecto. El «Esperado» y las capturas de cada uno están en el informe del PR #104, «Hallazgos (FAIL)»:<br>- **C-1:** si cambia la dirección de la deuda, no se muestra el saldo anterior tachado bajo la dirección nueva;<br>- **C-2:** Inicio en Yo conserva el consumo personal completo (privados más la parte compartida; 003 FR-045). Actividad en Yo muestra **solo los movimientos privados**, y su encabezado dice inequívocamente que son gastos privados. Se corrige solo la presentación: no cambian los cálculos, las consultas, los permisos ni los filtros;<br>- **C-3:** el estado que se muestra refleja la financiación **efectivamente aplicada**, y se conserva el historial autorizado de solicitudes;<br>- **C-4 y C-5:** se corrigen los textos;<br>- **C-6:** se muestra inequívocamente que la solicitud fue cancelada;<br>- **C-7:** una aprobación sin fondos suficientes no se presenta como viable. Se muestra el mensaje específico de la spec: «Tus aportes cambiaron: ahora tienes $X en {meta}» (004, US7, escenario 9). Las validaciones del servidor quedan intactas |
| 30.4 | Orden | **Primero este PR documental**, revisado, aprobado y fusionado. **Después**, el PR de código de 30.2. Ninguna corrección de código empieza antes de ese merge |
| 30.5 | Dos hitos separados | **Aceptación técnica de MVP-1.** Es lo que significa, desde esta decisión, **«declarar MVP-1»** y «MVP-1 declarado», en este maestro, en las decisiones 27 a 29 y en las specs 005, 006 y 007. Requiere:<br>- C-1 a C-7 corregidos en el PR de 30.2, con sus regresiones y evidencia nueva;<br>- el CI sobre el commit candidato (005, paso 4);<br>- **todas las demás verificaciones de la spec 005, sin rebajar ninguna:** técnicas, de dispositivo, de accesibilidad, de seguridad, de privacidad, de restauración y de aprobación humana. Eso incluye la entrada al gate (FR-001, con 004-T084 y T085; 004-T084, en el nivel B desde el 1 de diciembre de 2026, decisión 31), el inventario de FR-002 sin filas abiertas, S1–S5 aprobadas por los dos (SC-010), el humo de release, las verificaciones V1 a V12 y V15, la **restauración real** de la 24.9 (FR-061, V14), los registros de Vercel de la **sesión concentrada en producción** (FR-013; **desde el 1 de diciembre de 2026, la sesión se hace en `juntia-dev` y se revisan los registros del servidor de la app** (decisión 31, segunda precisión del 1 de diciembre de 2026); **enmendado el 27 de noviembre de 2026**, detalle abajo, «Decisión de los fundadores del 27 de noviembre de 2026: FR-013 con una sesión concentrada en producción»; hasta entonces decía «los registros de Vercel de una semana de uso en producción con actividad representativa»), la tabla de idempotencia (FR-068), la checklist de release firmada (FR-069) y la aprobación de los dos sin fallos críticos abiertos (FR-082);<br>- el PR documental de declaración (005-T109).<br>Las verificaciones que la 005 hacía al final del periodo de uso (V14, FR-013 y FR-068) se hacen antes de declarar, después del paso 6. **Enmienda del 1 de diciembre de 2026** (decisión 31, precisión del 1 de diciembre de 2026): V14, la restauración real, pasa a la condición previa al uso con datos reales; FR-013 y FR-068 siguen antes de declarar. La tabla SC-001 a SC-012 de la 005 conserva **SC-011** visible con el estado «Pendiente · validación por uso real (30.6)»: no es una excepción ni una prueba superada, solo cambia su momento, y queda fuera de lo que debe estar superado para declarar. FR-002 y SC-003 siguen sin filas abiertas.<br>**Validación por uso real de MVP-1.** Son los **7 días consecutivos de uso diario real** de la 24.10, con sus reglas: al menos un fin de semana y una liquidación (005, V13); despliegues de producción congelados durante los 7 días y reinicio del periodo ante un fallo crítico (25.5); la valoración por separado de cada fundador en los cuatro ejes, con las tres preguntas de §6.7 (FR-081, SC-011), que la 005 sitúa **tras** el periodo; la lista de MVP-2 de los fallos no críticos que salgan de ese uso (FR-083); y, desde el 27 de noviembre de 2026, la **repetición de la revisión de registros de Vercel de FR-013** sobre esos 7 días (nota del 27 de noviembre, abajo). **No se elimina: se aplaza** (30.6). No bloquea la aceptación técnica, y por tanto tampoco la implementación de Planes (27; 28.18).<br>**Enmienda del 29 de noviembre de 2026** (decisión 31): la lista de lo que requiere la aceptación técnica es la del **nivel A** (31.1 y 31.2). S1–S5 aprobadas por los dos (SC-010), V2, V4 a V9 y el CLS en iPhone salen de ella: V4, V6, V7 y V8 pasan a la validación por uso real (31.3), y V2, V5 y V9, al gate de apertura al público (31.4). Ninguna se da por superada |
| 30.6 | Cuándo se hace la validación por uso real | **Decidida el 26 de noviembre de 2026** (texto literal abajo). Los siete días consecutivos de validación por uso real **empiezan cuando Planes (006), Recurrentes y calendario (007) y el Presupuesto integral v1 estén aceptados y en producción**. Se mantienen las condiciones de la 24.10 y la 25.5: la congelación de despliegues durante el periodo, el reinicio ante un fallo crítico y la valoración individual de los dos fundadores. El gestor abre el periodo (005-T094) cuando se cumple la condición, y el resultado se registra en esta sección. Durante el periodo se repite la revisión de registros de Vercel de FR-013 (nota del 27 de noviembre de 2026, abajo), y su resultado se registra con el del periodo. **Desde el 29 de noviembre de 2026** (decisión 31.3), el periodo incorpora también las comprobaciones completas de V4, V6, V7 y V8 de la 005. **Precondición de T094** (30.7): antes de abrir el periodo, los dos ejecutan el escenario humano completo de §4 (005, V13, «Antes del periodo»). La congelación, los fallos críticos y el reinicio de los 7 días siguen la 25.5 y no se confunden con la excepción de 30.2. El PR de declaración (005-T109) deja escrito que la validación por uso real sigue pendiente, con esta condición de inicio. **Enmienda del 2 de diciembre de 2026 (decisión 32):** el uso con datos reales y el nivel B empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes. *Constancia:* mientras fue propuesta `[P]`, regía que la validación quedaba pendiente con el momento abierto, sin darla por hecha ni por innecesaria; también se presentó como alternativa un conjunto menor (Planes y Recurrentes), que los fundadores no eligieron |
| 30.7 | La corrida delegada y el escenario de §4 (FR-080) | **Decidida el 26 de noviembre de 2026** (texto literal abajo). **Exclusivamente para la aceptación técnica de MVP-1**, la sesión guiada de FR-080 (005-T092) **se sustituye** por la corrida delegada del PR #104 y la nueva evidencia de las correcciones C-1–C-7. Los fundadores aceptan expresamente las diferencias de cobertura documentadas en la tabla «Diferencias de la corrida delegada (30.7)», abajo. **El escenario humano completo** se ejecuta antes de iniciar los siete días de validación por uso real, **como precondición de T094**. La sustitución **no acredita anticipadamente ninguna otra verificación humana ni de dispositivo**, y no sustituye SC-012 de las specs 002–004, 004-T084 (que sigue exigiendo una salida humana con cuentas reales como condición de entrada al gate, FR-001), SC-010, FR-082 ni las demás verificaciones pendientes. **Nota del 1 de diciembre de 2026** (decisión 31): SC-012 de las specs 002 a 004, incluida 004-T084, pasa al uso real (nivel B), con la respuesta literal «Sí, al nivel B» para 004-T084. La sustitución de la 30.7 sigue sin acreditarlas *Constancia:* mientras fue propuesta `[P]`, regía que FR-080 seguía exigiendo la sesión guiada de los dos (005-T092) para la aceptación técnica |
| 30.8 | S-1 a S-8 | **Pendientes de valoración futura**, registradas en `docs/BACKLOG_MVP2.md`. No están autorizadas ni forman parte de la excepción de 30.2. S-6 es el F02 ya registrado (24.4), no un hallazgo nuevo |
| 30.9 | Lo que se mantiene de N-8 | La precedencia de Planes (28.5; 28.18, condiciones 4 y 6), los gates independientes de cada spec (28.18, condición 5, y su regla operativa) y las demás restricciones de N-8 (28.18 y 28.19). La **condición 10** de la 28.18 queda así: el gate de MVP-1 sigue intacto salvo la excepción de 30.2. La aceptación técnica conserva todas sus verificaciones, y la validación de siete días se conserva, aplazada (30.6), con la 25.5 aplicada a su periodo. Enmienda la 24.10, la 25.5 y la condición 10 de la 28.18 (notas allí) |

**Decisiones de los fundadores del 26 de noviembre de 2026 (30.6, 30.7 y FR-013).** Respondieron a las propuestas 30.6 y 30.7 y a FR-013 después del GO de la revisión adversarial del PR #107 (`b348862`). El gestor transmitió su texto, que se reproduce literalmente:

> **Decisiones de los fundadores — 30.6 y 30.7**
>
> **30.6 — Aprobada.** Los siete días consecutivos de validación por uso real comenzarán cuando Planes, Recurrentes y calendario y Presupuesto integral v1 estén aceptados y en producción.
>
> Se mantienen las condiciones de 24.10 y 25.5, incluida la congelación de despliegues, el reinicio ante fallos críticos y la valoración individual de ambos fundadores.
>
> **30.7 — Aprobada.** Autorizamos sustituir la sesión guiada de FR-080, exclusivamente para la aceptación técnica de MVP-1, por la corrida delegada del PR #104 y la nueva evidencia de las correcciones C-1–C-7.
>
> Aceptamos expresamente las diferencias de cobertura documentadas. Ejecutaremos el escenario humano completo antes de iniciar los siete días de validación por uso real, como precondición de T094.
>
> Esta sustitución no acredita anticipadamente ninguna otra verificación humana ni de dispositivo, ni sustituye SC-012 de las specs 002–004, 004-T084, SC-010, FR-082 o las demás verificaciones pendientes.
>
> **FR-013 — Sin excepción.** Mantenemos el requisito de una semana de registros de producción con actividad representativa. Intentaremos acreditarlo mediante las verificaciones del candidato en producción. Si no resulta posible, se nos deberá presentar la situación y solicitar una decisión expresa.
>
> Registra literalmente estas decisiones, incorpora los ajustes F107-8 y F107-9 y prepara el delta para la revisión final de fidelidad.
>
> No iniciar las correcciones de C-1–C-7 hasta que el PR #107 esté aprobado y fusionado.
>
> Se mantienen la precedencia de Planes, los gates independientes y las restricciones de N-8.

**Diferencias de la corrida delegada (30.7).** Lo que la corrida del PR #104 no cubre respecto a la sesión guiada de FR-080 (informe, «Entorno» y «Método y capas»):

| Diferencia | En la corrida delegada | En la sesión guiada de FR-080 |
| --- | --- | --- |
| Alta de las cuentas | Creadas por vía administrativa, ya verificadas, sin pasar por la verificación del correo | Cuentas de los fundadores, con su alta y su verificación reales |
| Navegador y dispositivo | Chromium emulado (Playwright y el navegador integrado), sin dispositivo real | Teléfono y escritorio de cada fundador |
| Escritorio | Revisión a 1440 y, en la ronda 2, solo anotar, liquidar y aportar | Escenario completo en escritorio |
| Quién lo ejecuta | Un agente | Los dos fundadores |
| Qué acredita | La aritmética y la privacidad de lo recorrido; no la comprensión humana de las cifras | Que los dos terminan cada tarea sin ayuda y leen bien cada cifra |
| Cuentas y datos | Ficticios, en `juntia-dev`, sin cuentas ni dispositivos de los fundadores | Cuentas reales de los fundadores en producción |

**FR-013 en la aceptación técnica (30.5).** **Enmendado de nuevo el 1 de diciembre de 2026** (decisión 31, segunda precisión del 1 de diciembre de 2026): la sesión concentrada se hace en `juntia-dev`, no en producción. **Enmendado el 27 de noviembre de 2026** por la nota siguiente: para la aceptación técnica, la semana de registros se sustituye por la sesión concentrada en producción. El texto de este párrafo se conserva como constancia de lo que regía hasta entonces. FR-013 pide revisar los registros de ejecución de Vercel de **una semana de uso**. Se conserva esa ventana: una semana de registros de producción que contenga **actividad representativa** (anotar, editar, compartir, liquidar, metas, solicitudes y exportar). Se registran la versión desplegada que generó los registros, las operaciones que se ejecutaron en esa semana y las búsquedas con su número de coincidencias, nunca las líneas. No exige los 7 días de uso personal de la validación por uso real, y **no se da por superado con la corrida de `juntia-dev`**. **Decisión de los fundadores del 26 de noviembre de 2026: sin excepción.** Se mantiene el requisito de una semana de registros de producción con actividad representativa. Los fundadores intentarán acreditarlo con las verificaciones del candidato en producción. Si no resulta posible, se les presenta la situación y se les pide una decisión expresa; ni el agente ni el gestor la toman.

**Decisión de los fundadores del 27 de noviembre de 2026: FR-013 con una sesión concentrada en producción.** La decisión «FR-013 — Sin excepción» del 26 de noviembre pedía que, si la semana de registros de producción no se podía acreditar, se presentara la situación a los fundadores y se les pidiera una decisión expresa. El gestor la presentó: sin uso real hasta la validación aplazada (30.6), una semana de registros de producción no tendría actividad que revisar. Alejandro transmitió las respuestas en el chat del gestor. Se reproducen literalmente, primero la que dio antes de la propuesta y después su respuesta a ella:

> «no no no la idea es sacar todo lo otro no esperar una semana, ademas q va a salir si no esta siendo usado es ilogico 7 dias de logs si nadie lo esta usando»
>
> «sí, que lo haga el agente y la idea es empezar a implementar todo lo otro»

Lo que aprobaron es la propuesta del gestor, que se registra así:

1. **Sesión concentrada en producción.** Solo para la aceptación técnica de MVP-1, la semana de registros de Vercel de FR-013 se sustituye por una sesión concentrada en producción:
   - se hace después del despliegue del candidato, tras el paso 6 del plan de la 005 y antes de declarar;
   - la ejecuta **un agente** con dos cuentas de prueba dedicadas, como la corrida delegada del PR #104 (30.7);
   - recorre todas las operaciones de la corrida completa (`specs/005-gate-mvp-1/corrida-completa.md`), incluidos errores provocados.
2. **Revisión de los registros de esa ventana.** Se revisan los registros de ejecución de Vercel de la ventana de la sesión **por bloques mientras se ejecuta**, sin esperar a que termine (ver «Retención de los registros y revisión por ventanas», F118-6 y F118-8), con las mismas búsquedas que ya pide FR-013: importes, comercios, notas y tokens (005-T098). Se registran la versión desplegada, las operaciones ejecutadas y las búsquedas con su número de coincidencias, nunca las líneas. Una coincidencia es un defecto de privacidad.
3. **Repetición durante la validación por uso real.** La misma revisión de registros se repite durante los 7 días de validación por uso real (30.6). Así la comprobación se refuerza en lugar de perderse. Como el resto de esa validación, no bloquea la aceptación técnica, y su resultado se registra con el del periodo.

Con esto la aceptación técnica no espera una semana.

**Qué autoriza la sesión al agente, y qué no** (revisión adversarial del PR #118, F118-1). **Nota del 1 de diciembre de 2026** (decisión 31, segunda precisión del 1 de diciembre de 2026): la sesión ya no se hace en producción, sino en `juntia-dev`; este párrafo queda como constancia de las condiciones que regían para producción. La sesión es una excepción acotada a las dos cuentas de prueba dedicadas, no una autorización general para escribir en producción. Concilia así la regla común de `specs/005-gate-mvp-1/contracts/human-verifications.md` («nada de gastos de prueba en producción»), que sigue rigiendo para todo lo demás.

- **Autoriza** solo operaciones funcionales de la app, hechas con sesiones normales de usuario de las dos cuentas dedicadas: las mismas pantallas y acciones que usaría una persona.
- **De la corrida del PR #104 se reutilizan sus recorridos funcionales**, no sus operaciones privilegiadas de `juntia-dev`: crear usuarios de Auth ya verificados, generar el enlace de recuperación o enumerar usuarios con la clave de servicio.
- **No autoriza** usar claves privilegiadas de producción, cuentas personales ni datos reales; modificar Auth ni RLS; migraciones; ni tocar infraestructura (Vercel, Supabase o variables de entorno).
- **La preparación administrativa de las dos cuentas** la hacen los responsables autorizados, los fundadores o el gestor, con los procedimientos existentes. El agente no la hace.
- **Los errores provocados son controlados**: los que una persona puede provocar desde la interfaz con esas dos cuentas, sin afectar a usuarios reales ni a la disponibilidad del servicio.

**Qué se registra y cuándo se da por superado** (F118-2). Para la sesión y para cada revisión de registros: el commit candidato y el identificador del despliegue; el inicio y el fin de la ventana; la confirmación de que los registros disponibles **cubren** toda la ventana; las operaciones y los errores controlados ejecutados; las búsquedas y sus recuentos; y el resultado, **PASS**, **FAIL** o **NO VERIFICADO**. Una consulta vacía o una ventana que no se puede acreditar no equivale a PASS: el resultado es NO VERIFICADO y FR-013 no se marca. Nunca se guardan líneas sensibles.

**Retención de los registros y revisión por ventanas** (F118-6). Según la documentación oficial de Vercel (<https://vercel.com/docs/logs/runtime#limits> y <https://vercel.com/docs/plans/hobby>), el plan Hobby, en el que está Juntia (§7.1), conserva los registros de ejecución **1 hora**; Pro, 24 horas. Es un dato verificable de esas páginas, y la suscripción real la comprueba la dueña. *Antecedente* (F118-9): un límite de **4.000 filas** figuraba en la documentación de enero de 2026 y ya no figura en las páginas actuales. Los límites efectivos de volumen se comprueban **antes** de ejecutar cada revisión. Por eso ninguna revisión de FR-013 puede esperar al final de un periodo largo:

- **Ventanas compatibles con la retención efectiva.** Cada revisión cubre una ventana que se revisa con margen antes de que expire. También comprueba que la consulta no se ha truncado por un límite de volumen: si una ventana pudo truncarse, no está cubierta.
- **En la sesión concentrada, revisión por bloques mientras se ejecuta**, sin esperar a que termine. *(Desde el 1 de diciembre de 2026 (decisión 31, segunda precisión del 1 de diciembre de 2026), la sesión revisa los registros del servidor de la app en `juntia-dev`, también por bloques; la retención de Vercel sigue rigiendo la revisión repetida de los 7 días.)* Cada bloque queda dentro de la retención y registra lo de F118-2: su ventana, sus recuentos y su resultado. La sesión entera es PASS solo si todos sus bloques son PASS y, entre ellos, cubren la ventana completa sin huecos.
- **Si no se puede acreditar la cobertura**, el resultado es NO VERIFICADO y se consulta a los fundadores. No se rebaja a PASS.
- **Solo se guardan recuentos y resultados**, nunca líneas.
- Existen otras vías para conservar registros más tiempo, como un plan de pago o los log drains. Cada una sería una decisión aparte de los fundadores, y esta nota no la propone.

**La repetición durante la validación por uso real** (F118-4 y F118-6). La validación por uso real (005-T095, V13) exige también la salida de la revisión repetida de FR-013, que cubre los 7 días con ventanas compatibles con la retención efectiva, según el párrafo anterior. **Antes de abrir el periodo (005-T094)** se acredita que existe un procedimiento viable para cubrir los 7 días completos. Con la retención de Hobby, una revisión diaria perdería unas 23 horas de cada día, así que no basta. Si no se puede acreditar ese procedimiento, o si durante el periodo una ventana queda sin cubrir, el resultado es NO VERIFICADO y se consulta a los fundadores. Una coincidencia es una fuga de privacidad: activa T096 y el reinicio del periodo (25.5). Nada de esto bloquea la aceptación técnica.

**Cronología** (F118-5). *(Desde el 1 de diciembre de 2026 (decisión 31, segunda precisión del 1 de diciembre de 2026), la sesión se hace en `juntia-dev` y no deja datos en producción: la cronología ya no relaciona la sesión con T097 ni con T099.)* Se registra el orden efectivo de la sesión concentrada, de T097 (copia y restauración real) y de T099 (tabla de idempotencia), y con él dos datos: si la copia restaurada contiene los datos de la sesión y si la medición de la tabla de idempotencia incluye sus operaciones. **Enmienda del 1 de diciembre de 2026** (decisión 31, precisión del 1 de diciembre de 2026): T097 ya no va antes de declarar. Se registra el orden de la sesión y de T099, y T097 se hace después, antes del uso con datos reales, cuando las cuentas de prueba ya se habrán eliminado.

**Qué enmienda.** La decisión «FR-013 — Sin excepción» del 26 de noviembre, cuyo texto literal se conserva arriba como constancia; la redacción de 30.5 («los registros de Vercel de una semana de uso en producción con actividad representativa»); y el párrafo «FR-013 en la aceptación técnica (30.5)».

**Lo que no cambia.** Lo demás de FR-013: la app no envía analítica y las respuestas de error no llevan importes ni notas. La revisión de registros sigue sin darse por superada con la corrida de `juntia-dev`. **Precisión del 1 de diciembre de 2026** (decisión 31, segunda precisión del 1 de diciembre de 2026): la que no vale es la corrida del PR #104; la sesión concentrada nueva, con un build de producción contra `juntia-dev`, es la que acredita FR-013 para la aceptación técnica. Ninguna otra verificación de 30.5 cambia. La sesión concentrada no es la sesión guiada de FR-080 ni el escenario humano completo, que siguen rigiéndose por la 30.7, ni acredita ninguna otra verificación humana o de dispositivo. Tampoco es la validación por uso real (30.6). La 30.9 no cambia. Esta nota registra solo lo que afecta a FR-013.

**Las dos cuentas de prueba y sus datos después de la sesión: decidido el 27 de noviembre de 2026, opción (a).** **Sin objeto desde el 1 de diciembre de 2026** (decisión 31, segunda precisión del 1 de diciembre de 2026): la sesión se hace en `juntia-dev` y no se crean cuentas de prueba en producción, así que no hay nada que eliminar allí. Lo que sigue, incluidos los custodios, queda como constancia. Nació como `[P]` del redactor, con las dos opciones de la tabla. El gestor preguntó a los fundadores: «¿Eliminamos las dos cuentas de prueba con el procedimiento completo de FR-067 al terminar?». Su respuesta literal, transmitida por el gestor, es:

> «Sí, eliminarlas»

Queda así:

- las dos cuentas se eliminan **después** de T097, T098 y T099, con el procedimiento completo de FR-067 de la fila (a). **Enmienda del 1 de diciembre de 2026** (decisión 31, precisión del 1 de diciembre de 2026): después de T098 y T099; T097 ya no va antes de declarar;
- la autorización de las identidades ficticias se acredita mediante sus custodios, como dice «Aprobaciones en la opción (a): custodios»;
- la fase 2, la de Auth, la hace la dueña;
- si el contrato no admite el caso, se aplica la regla de parada;
- después se hace una copia cifrada nueva, sin repetir V14. **Enmienda del 1 de diciembre de 2026** (decisión 31, precisión del 1 de diciembre de 2026): esa copia posterior pasa a la condición previa al uso con datos reales. La copia del mismo día que exige el procedimiento de borrado (`specs/005-gate-mvp-1/contracts/account-deletion.md` §3, campo `backup`) es parte de FR-067 y no cambia.

Esta decisión no ejecuta nada: la eliminación ocurre en su momento, con sus aprobaciones y el «sí» de cada fase que escribe. *Constancia:* mientras fue `[P]`, regía que las cuentas y sus datos se quedaban como estaban, sin usarse para nada más, y que nadie las eliminaba. Las opciones, tal como se presentaron, se conservan debajo. Cualquier opción tenía que dejar intactas la restauración real (V14) y la privacidad: los datos de la sesión son ficticios y las cuentas no son de los fundadores.

| Opción | Qué se hace y quién | A favor | En contra |
| --- | --- | --- | --- |
| **(a) Eliminarlas** | Con el procedimiento de eliminación de FR-067 tal como lo fija `specs/005-gate-mvp-1/contracts/account-deletion.md` (§2 a §5), **después** de registrar T097 (V14), T098 y T099. Las dos cuentas forman pareja, así que el caso es el de **la pareja completa**: las dos personas, el grupo y todo lo de las dos. Requiere, como cualquier petición: aprobaciones **independientes** de las dos personas; una exportación por cuenta; el manifiesto con los UUID, el alcance, las aprobaciones, las exportaciones y las confirmaciones; y la copia de producción del mismo día. El gestor ejecuta las fases 0, 1 y 3 (bloqueo, borrado de datos y verificación final) con el procedimiento de migraciones, con el «sí» de un fundador antes de cada fase que escribe. **La fase 2, los usuarios de Auth de producción, la hace la dueña desde el panel de Supabase**, y el gestor registra el estado. Ver debajo cómo se acreditan las aprobaciones | Producción no guarda cuentas ni datos ficticios cuando empiece el uso real. Al hacerse después, la copia y la restauración de V14 y la medición de FR-068 ya se han hecho, y la eliminación no las afecta. Las copias anteriores conservan datos ficticios, sin efecto en la privacidad | Es un procedimiento largo, con pasos de las dos personas custodias y de la dueña. Para una futura sesión de prueba en producción habría que crear cuentas nuevas |
| **(b) Dejarlas aisladas** | Se conservan sin ningún vínculo con las cuentas de los fundadores. Un fundador cambia sus credenciales y las guarda; el agente deja de tenerlas | Se pueden reutilizar en sesiones de prueba futuras | Datos ficticios mezclados indefinidamente con los reales en los recuentos, en las copias y en la medición de FR-068; dos cuentas activas más en producción que vigilar |

**Aprobaciones en la opción (a): custodios** (F118-3). *(Sin objeto desde el 1 de diciembre de 2026, con el borrado; constancia.)* Las dos cuentas son identidades ficticias y no pueden aprobar por sí mismas. Cada una tiene **un custodio distinto**, uno de los fundadores, designado antes de la sesión. Cada custodio da la aprobación y la confirmación de su cuenta por su propio canal, con un texto que dice expresamente que aprueba como custodio de esa cuenta de prueba. También descarga la exportación de esa cuenta desde una sesión normal y calcula su huella. El manifiesto registra a cada custodio como quien aprueba. Así no se fabrica ningún consentimiento ni se desactiva ninguna guarda: el script valida lo mismo que en cualquier petición. **Regla de parada:** si el contrato o el script no admiten aprobaciones de un custodio, no se modifica el script ni se improvisa SQL. La eliminación no se hace, y se presenta la situación a los fundadores. **Paso previo** (recomendación de la revisión del PR #118): el gestor comprueba, leyendo `specs/005-gate-mvp-1/contracts/account-deletion.md` y el script, que admiten aprobaciones y confirmaciones de custodios. Lo hace **antes de crear las dos cuentas de prueba**, no al final, y sin cambiar el contrato ni el script. Si no las admiten, se presenta la situación a los fundadores antes de crear las cuentas.

**Recomendación del redactor, que los fundadores eligieron: (a).** Deja producción con solo datos reales cuando empiece el uso real, sin afectar a V14, que ya se habrá hecho. Después de la eliminación se hace una copia cifrada nueva, para que la copia más reciente no contenga los datos de prueba. No exige repetir V14.

**Ampliación de la excepción de 30.2: F111-12 (26 de noviembre de 2026).** El gestor transmitió la autorización de los fundadores («Sí, autorizado»), que se registra así: «Los fundadores autorizan el 26-nov-2026 un PR aparte para F111-12: aislar la prueba geométrica del aviso de Anotar sin rebajar el criterio, e instrumentar BottomSheet sin cambiar el producto». F111-12 es el fallo intermitente «rectángulos distintos del aviso» de `tests/a11y/routes.a11y.ts`, que la revisión del PR de 30.2 (PR #111) dejó fuera de su alcance (`specs/005-gate-mvp-1/diagnostico-aviso-anotar.md`). La autorización cubre solo esto: la prueba deja de medir el aviso durante el cambio de contexto que ella misma provoca, sin cambiar la medición, la aserción ni la tolerancia, y se mide `BottomSheet` desde un arnés de laboratorio. **No cubre** cambios en `BottomSheet`, en la hoja de Anotar ni en otro código de producto, el servidor, las consultas o `useWrite`, ni en otras pruebas, ni subir tolerancias o timeouts. Si la medición confirma un defecto del producto, su corrección necesita otra autorización expresa.

**Ampliación de la excepción de 30.2: desbordamiento de Actividad a 1440 px (26 de noviembre de 2026).** El gestor transmitió la autorización de los fundadores, cuya respuesta literal es «Sí, autorizado». Contestaban a la propuesta de un PR independiente y acotado que corrigiera el desbordamiento horizontal de «Actividad con datos extremos» a 1440 px, en el que la tabla «Movimientos del mes» llega a 1511 px. El barrido local de la revisión del PR de F111-12 (PR #116) lo encontró, y es previo a ese PR. **La autorización cubre solo esto:**

- cambios de presentación estrictamente necesarios para que la tabla de Actividad no desborde, con la causa demostrada antes de corregir;
- una regresión específica con datos extremos, en los dos temas, en los siete anchos y con el panel de detalle abierto.

**Condiciones:** no rediseñar Actividad; no ocultar el desbordamiento (nada de `overflow-x-hidden` global) ni recortar cifras, de modo que todos los dígitos y signos de los importes queden a la vista; no reducir la tipografía y mantener el escalado al 200 %; conservar el comportamiento responsive, la accesibilidad y el panel de detalle; y pasar por una revisión adversarial independiente antes del merge.

**No cubre** consultas financieras, permisos, filtros, validaciones, fórmulas ni el servidor (si la corrección los exigiera, se aplica la regla de parada de 30.2), ni la corrección de `BottomSheet` de F111-12, que sigue necesitando su propia autorización.

**Ampliación del alcance del PR #117 (27 de noviembre de 2026).** El gestor transmitió la autorización expresa de los fundadores. Su texto literal:

> Sí, autorizamos ampliar el alcance del PR #117, manteniendo las condiciones y la regla de parada de la decisión 30.2.
> El alcance adicional queda limitado a:
> 1. Corregir el desbordamiento demostrado de Inicio en Yo, a 390 px con texto al 200 %, incluyendo «Compartido · tu parte» y «Ver todo».
> 2. Investigar y reproducir el posible desbordamiento de la tabla de Actividad en Nosotros.
> 3. Investigar y reproducir el posible desbordamiento de las filas de aportes a metas dentro de Actividad.
> En los puntos 2 y 3, demostrar el defecto antes de modificar el producto. Si no se reproduce, documentar el resultado y no introducir cambios preventivos innecesarios.
> Condiciones:
> * Solo cambios de presentación estrictamente necesarios.
> * Mantener el diseño aprobado y sus tokens.
> * No reducir tipografías ni ocultar contenido financiero.
> * Todos los dígitos, signos e importes deben permanecer visibles.
> * No utilizar overflow-x-hidden global ni enmascarar el defecto mediante recortes.
> * Conservar el escalado al 200 %, la accesibilidad y el comportamiento responsive.
> * Verificar que los importes de la tabla no quedan ocultos detrás del panel de detalle. No basta con comprobar el ancho del documento.
> * Añadir regresiones específicas que fallen antes de la corrección y pasen después, con datos extremos, los siete anchos y los dos temas según corresponda.
> * No modificar consultas, permisos, filtros, validaciones, fórmulas, contratos financieros, modelo de datos ni servidor.
> * Mantener intactos los umbrales y exigencias del gate.
> Registrar esta ampliación expresa en la decisión 30 del maestro. Separar las correcciones en commits identificables dentro del mismo PR #117 para facilitar la revisión adversarial.
> BottomSheet continúa fuera de alcance. No se autoriza una auditoría general de diseño ni otras mejoras de presentación.
> Aplicar la regla de parada si aparecen defectos adicionales fuera de estos tres casos.
> Mantener el PR en Draft hasta completar las correcciones, las verificaciones locales y el brief consolidado para GPT. No lanzar CI todavía.
> El barrido completo del paso 4b sigue siendo obligatorio sobre el candidato definitivo de MVP-1.

Precisión del gestor: el punto 3 se refiere a las filas de aportes **dentro de Actividad**, no a la pantalla de Metas. **Límite:** esta ampliación no cubre otros desbordamientos ni otras pantallas; un defecto nuevo fuera de los tres casos se detiene y se notifica. Tampoco cambia lo que la ampliación anterior no cubre. El resultado de cada caso (causa demostrada o «no reproducido») está en `specs/005-gate-mvp-1/desborde-actividad-1440.md`.

**Ampliaciones de la ronda 2 del PR #117 (27 de noviembre de 2026).** La revisión adversarial del PR (ronda 1, NO-GO por las pruebas) pidió medir el 200 % también a 1280 y 1440. Esa medición destapó dos defectos previos fuera de los tres casos, y la regla de parada se aplicó. El gestor transmitió dos autorizaciones expresas de los fundadores.

- **A y B.** Respuesta literal: «Sí, autorizado, corrige A y B en el #117».
  - **A** es Actividad con la raíz al 200 % a 1280 y 1440: la columna de la lista se quedaba en 160/320 px junto al panel de 400.
  - **B** es el reparto del detalle de un gasto compartido al 200 % a 360–430.
  - **Condiciones:** un commit por defecto; para A, un cambio mínimo sin rediseñar el shell, con el enfoque revisado y aprobado por el gestor antes de implementarlo (una container query de Actividad con corte en 59.5rem, idéntica al 100 %); y todas las condiciones del 27 de noviembre.
- **Devolución del foco al cerrar el detalle de Actividad.** Respuesta literal: «opcion 1». Al cerrar el detalle con la ×, el foco caía en `body`, también en el diseño de hoy.
  - **Límite:** solo la devolución del foco al cerrar el detalle de Actividad, en Yo y Nosotros, con la × y con «Volver» por debajo de 1280.
  - **Cómo:** solo lógica de cliente en Actividad. Si la fila ya no existe, el foco va a un destino visible, nunca a `body`.
  - **Fuera de alcance:** el servidor, las consultas, las rutas, el shell y cualquier otro comportamiento de navegación.

- **La fecha privada de `ExpenseRow` (ronda 3).** Respuesta literal: «dale la opcion 1». Al exigir las fechas de Inicio a partir de las fixtures (F117-7), apareció que la elipsis de «Solo tú · fecha» cortaba la fecha a 390 con la raíz al 200 %. `ExpenseRow` es un componente compartido (`src/components/ui/expense-row.tsx`).
  - **Límite:** solo la fecha de esa línea, con la misma técnica que F117-3: va entera y baja de línea si no cabe, sin elipsis.
  - **Sin cambiar** la tipografía, los tokens ni nada más del componente.
  - **Comprobación pedida:** todas las pantallas que lo usan, sin ningún cambio al 100 % y con la fecha entera al 200 %.

**Estas ampliaciones no cubren** `BottomSheet`, otras pantallas con rejilla de lista y panel, el foco al abrir el detalle (no cambia: queda en `body`, como antes) ni el método de la suite para el 200 % (`font-size: 200%` en la raíz), que se mantiene. Un defecto nuevo fuera de A, B y el foco se detiene y se notifica.

**Ampliación: los dos fallos del paso 4b sobre el candidato del MVP-1 (27 de noviembre de 2026).** El barrido completo de accesibilidad del paso 4b sobre `main` en `64d2cb9` (el merge del PR #117) dio 157/159. El gestor transmitió la autorización de los fundadores, cuya respuesta literal es «Sí, autorizado, corrige los dos en un PR aparte». Los dos fallos:

1. Análisis en Nosotros a 320 px con la raíz al 200 %: el documento medía 326 (≤ 320).
2. La hoja M3 «Invitar a mi pareja» a 390 px al 200 %: el título quedaba bajo la ×.

**Límite:** solo esos dos fallos, los dos en un PR aparte, el #119 (en Draft), con un commit por defecto, con la causa demostrada antes de corregir y las condiciones del 27 de noviembre.

- **Análisis:** el enfoque de filas en dos líneas con una container query y roles ARIA explícitos lo aprobó el gestor.
- **M3:** como en local no fallaba (pasaba por 1,2 px), el gestor aprobó seguir con la causa medida. También aprobó la opción (a), que cambia la estimación del ancho del título en `SheetTitle` por una tabla de Brygada 1918 500 medida sobre la fuente real, con un 2 % de margen entre plataformas. `SheetTitle` es un componente compartido, y la condición es que nada cambie al 100 % en las hojas que lo usan.
- **No cubre** `BottomSheet`, el shell, `longestWordEm` (tarjetas de meta y acceso) ni otras pantallas. Un defecto nuevo fuera de estos dos se detiene y se notifica.

**Continuación del PR #119 (27 de noviembre de 2026).** El paso 4b sobre `a21b1a9` (el merge del #119) dio 159/161: dos fallos.

1. **La geometría real de `SheetTitle` en CI Linux:** lo medido es que, con la misma letra y la misma columna, Linux pinta cada palabra entre −0,42 y +0,547 px más **por letra**, y el 2 % del #119 no lo cubría. Que la causa sea el redondeo por glifo de FreeType es una hipótesis fuertemente respaldada, no demostrada glifo a glifo; los 0,6 px son una reserva empírica.
2. **El localizador «SOLO TÚ» de `couple.a11y.ts`:** lo observado en local es que contaba dos elementos y que la copia que sobraba estaba en el `<div hidden id="S:0">` del streaming de React. Que en CI pasara lo mismo es la explicación probable; el snapshot de CI muestra una sola copia accesible.

El gestor aprobó corregir los dos, **dentro de la misma autorización** («Sí, autorizado, corrige los dos en un PR aparte»), como continuación de la corrección de M3, en otro PR aparte y sin ampliar el alcance:

- en `SheetTitle`, la opción B: una reserva de 0,6 px por letra en lugar del 2 %;
- en la prueba, el localizador acotado al grupo de estado.

**Lo que queda registrado:** los títulos de 4,5 a 10 px a 320 al 200 % eran una limitación **previa** del diseño aprobado (corrección 5), registrada en `docs/BACKLOG_MVP2.md` como defecto de diseño pendiente de valoración. **Resuelto por F120-1** (abajo), **pendiente de acreditación en CI**.

**Adaptación de la cabecera de los diálogos, F120-1 (28 de noviembre de 2026).** La revisión adversarial del PR #120 (F120-1, alta) señaló que el título se achicaba al ampliar el texto: «Crear presupuesto» pasaba de 23 px a 11,55 px a 360 y a 16,86 px a 390 al 200 %. Eso no acredita FR-042 ni WCAG 1.4.4. Se aplicó la regla de parada. El gestor transmitió la autorización de los fundadores, cuyo texto literal es:

> Sí, autorizamos la adaptación localizada de la cabecera de los diálogos para resolver F120-1 dentro del PR #120.
> Condiciones:
>
> * Con texto al 100 %, conservar exactamente el diseño actual de las 14 variantes, acreditado mediante comparación visual y geométrica en los siete anchos y ambos temas.
> * Cuando el texto ampliado no quepa entre los controles, permitir que el título ocupe una fila independiente debajo de ellos.
> * Al 200 %, permitir el crecimiento efectivo del título hasta su tamaño tipográfico ampliado normal (46 px), admitiendo varias líneas. No resolver nuevamente el problema reduciendo la tipografía.
> * Conservar los botones, sus funciones, objetivos táctiles, orden de teclado, foco y semántica accesible. Mantener un único título accesible.
> * Preferir una solución CSS basada en el espacio disponible, sin detección del sistema operativo ni dependencias innecesarias de JavaScript.
> * Limitar los cambios a la cabecera de las hojas y sus consumidores estrictamente necesarios. No modificar BottomSheet, shell, contenido de formularios, consultas, permisos, fórmulas ni servidor.
> * Presentar primero el enfoque técnico y las capturas comparativas, especialmente a 320, 360 y 390 al 200 %, para su aprobación antes de implementar.
> * Incorporar una regresión que falle con la implementación anterior y compruebe el crecimiento efectivo del texto, además de la ausencia de recortes y solapamientos.
> * Evaluar si la reserva por letra sigue siendo necesaria con la nueva distribución. No conservar complejidad innecesaria ni retirarla sin evidencia.
> * Mantener la regla de parada y la revisión adversarial independiente de GPT.
>
> Registrar esta autorización en la decisión 30. Corregir también F120-2, F120-3 y F120-4.
> Mantener el PR en Draft. No lanzar CI hasta aprobar el enfoque, implementar la corrección y superar la revisión adversarial.
> No ampliar el alcance a otras mejoras de diseño. El objetivo sigue siendo cerrar MVP-1.

**Límite:** solo la cabecera de las hojas que llevan `SheetTitle` y sus consumidores estrictamente necesarios, dentro del PR #120. El enfoque se presenta antes de implementarlo.

**Aprobación del enfoque de F120-1 (28 de noviembre de 2026).** Los fundadores lo aprobaron con la respuesta literal «Sí, aprobado». Respondían a: «¿Aprueban el enfoque, con el corte único y conservando la reserva por letra?». El enfoque aprobado:

- **Corte único:** la cabecera de las hojas pasa a ser `@container/sheethead`, y cuando mide menos de `16.5rem` (solo con el texto ampliado) el título baja a su propia fila, debajo de los controles, y crece hasta su tope.
- **Reserva por letra:** se conserva como red de seguridad a 320 al 200 %, con su justificación en el código y en la especificación.

**Paso 4c sobre el candidato `d99a71e` (28 de noviembre de 2026).** El laboratorio (run 46201658127) dejó cinco tramos en rojo. Cuatro son el residuo de fuentes tardías de la 26.1: `cls-balance`, `cls-plan`, `cls-metas` y `firefox-cls-2a`, con los mismos valores que la corrida de la excepción. El quinto, `webkit-e2e-1`, es una carrera de la prueba con el refresco del contexto al hidratar. El detalle está en `specs/005-gate-mvp-1/evidence.md`, «Paso 4c sobre `d99a71e`». El gestor preguntó a los fundadores:

1. si el CLS de Plan de 0,025018 queda dentro del «≤ 0,025» de la 26.1;
2. si se autoriza un PR solo de pruebas para `webkit-e2e-1` y la carrera de Safari se anota en el backlog sin tocar el producto.

La respuesta literal:

> Sí, aprobamos las dos.

Las dos decisiones:

- **Precisión de la 26.1 (Plan):** el CLS de Plan de **0,025018** (0,02501804368471035) está **dentro de la excepción**. Es el mismo valor, al último decimal, que midió la corrida de la excepción (44445684478); el texto de la 26.1 lo redondeó a 0,025. La redacción de la 26.1 no cambia: esta precisión la acompaña. Con ella, los cuatro tramos quedan **«rojo por excepción aprobada»**.
- **`webkit-e2e-1`:** se autoriza un **PR solo de pruebas** para que `routerSettled` (`tests/e2e/fixtures.ts`) espere también a que se resuelva el contexto antes del `goto` siguiente, sin subir timeouts ni añadir reintentos y sin tocar `src/`. Si arreglarlo exigiera tocar producto, se aplica la regla de parada. La carrera del lado del producto en Safari (en la primera visita, una navegación de documento mientras sigue en vuelo el refresco de hidratación del contexto recarga la ruta actual) **se anota en `docs/BACKLOG_MVP2.md`**, pendiente de valoración, sin tocar el producto.

**Excepción a T074 para el PR #121 (29 de noviembre de 2026).** T074 (`specs/005-gate-mvp-1/tasks.md`) exige que cada commit candidato nuevo pase el 4a, el 4b y el 4c completos. La revisión adversarial del #121 (F121-4) lo señaló y recomendó una excepción expresa. El gestor preguntó a los fundadores: «¿Autorizan repetir solo el 4a y WebKit tras el #121, reutilizando el resto?», con las condiciones de abajo. La respuesta literal:

> Sí, autorizado.

**Límite.** Es una **excepción única al PR #121**. No cambia T074, ni el gate, ni el paso 4 para ningún otro PR. Vale solo si el #121 contiene solo pruebas y documentos. Cualquier otro PR que cambie el candidato vuelve a T074: el 4a, el 4b y el 4c completos.

**Procedimiento, tras el merge del #121.** Lo ejecuta el gestor, en este orden; los resultados se rellenan en `specs/005-gate-mvp-1/evidence.md`, «Paso 4 tras el #121».

1. **Comprobación mecánica de equivalencia, antes de reutilizar nada.** La hace el gestor y se registra:
   - la **lista cerrada de archivos** entre `d99a71e` y el `main` nuevo (`git diff --name-only d99a71e <nuevo>`). Solo puede contener los autorizados: `tests/e2e/fixtures.ts`, `tests/e2e/access-account.e2e.ts`, `docs/JUNTIA_MASTER.md`, `docs/BACKLOG_MVP2.md` y `specs/005-gate-mvp-1/evidence.md`;
   - la **identidad**, sin ninguna diferencia, de `src/`, `public/`, la configuración de build y de pruebas (`next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`), `package.json` y `package-lock.json`, `supabase/` (migraciones, configuración y `seed.sql`), `.github/`, `playwright.config.ts`, `scripts/` y las siembras de las pruebas (`tests/support/`, `tests/integration/support/`);
   - que **ningún tramo reutilizado ejecuta los módulos cambiados**, ni directa ni transitivamente: ningún archivo de `tests/a11y/`, `tests/evidence/`, `tests/support/` ni de los scripts del job `release` importa `tests/e2e/fixtures.ts` ni `tests/e2e/access-account.e2e.ts`. En `d99a71e` los importan o los nombran las cinco specs de `tests/e2e/`, `tests/dev-target-tools.test.ts`, `tests/ci-command.test.ts` y `scripts/e2e-select.mjs`. Todos corren en el 4a (jobs `app` y `e2e`) y las specs, también en `webkit-e2e`.
2. **El 4a completo** sobre el `main` nuevo (`gh workflow run ci.yml --ref main`, sin entradas).
3. **Los dos tramos `webkit-e2e`** sobre el `main` nuevo (`-f release_lab=true -f release_legs=webkit-e2e`).
4. **Evidencia reutilizada.** El 4b (run 46200960499) y los otros 23 tramos del 4c (run 46201658127) se registran como **evidencia reutilizada del SHA `d99a71e`**, con ese SHA y esos runs. **Nunca se presentan como ejecutados sobre el SHA nuevo.**
5. **Si falla cualquier comprobación del punto 1, la excepción no aplica:** se repite el paso 4 completo sobre el `main` nuevo, como exige T074. Si falla el 4a o un `webkit-e2e`, el fallo se trata como dice T074.
6. **La etiqueta del paso 5** va al SHA nuevo, después de comprobar la equivalencia y con el 4a y los dos `webkit-e2e` en verde.

**Lo que esta decisión no autoriza.** Ningún código fuera del PR de 30.2, ni ese PR antes del merge de este. Ni migraciones, ni cambios del modelo de datos o de las fórmulas financieras, ni funcionalidades nuevas, ni S-1 a S-8. No declara MVP-1: la declaración sigue siendo el PR de 005-T109, con todas sus condiciones. No rebaja ninguna verificación, umbral ni revisión adversarial. No cierra ningún `[V]` y no da por hecha la entrada al gate (FR-001: 004-T084 y T085), que no cambia. No reescribe el informe del PR #104.

**Lo que no cambia.** La 24.9 (copia semanal, pérdida máxima de 7 días y restauración real antes de declarar; la restauración real, antes del uso con datos reales desde el 1 de diciembre de 2026, decisión 31), la 24.6 y la excepción de Android, las demás filas de las decisiones 24 y 25, las decisiones 26 a 29, el spike de precios tras cuatro semanas de uso estable (§11) y todo lo de la decisión 28, «Lo que no cambia».

> **Enmienda del 29 de noviembre de 2026** (decisión 31). La 30.5 conserva todas las verificaciones de la spec 005, pero ya no todas son de la aceptación técnica: la decisión 31 las reparte en tres niveles. Ninguna se elimina ni se marca como superada. La 24.6 también cambia allí: el CLS en iPhone con el Mac pasa al gate de apertura al público.

#### Decisión 31: aceptación técnica para uso privado, verificaciones en tres niveles e inicio de Planes

Los fundadores la tomaron el 29 de noviembre de 2026. El gestor transmitió su contexto y su respuesta. Primero, el contexto en sus palabras, literal:

> «lo q quiero q entiendas es q lo mas probable es q la app se quede para nosotros dos si se va a abrir al publico digamos q es despues de meses de maduracion»

Antes había dicho, también literal:

> «las pruebas de mac seran al final final final por ahora no interesan mientras esto solo sea para los dos y ya te habia dicho q los nuevos features como los planes o el planeador financiero no pueden estar bloqueados por esto»

El gestor les presentó la propuesta que había recomendado la revisión adversarial independiente (GPT) y les preguntó: «¿Aprueban la reorganización en tres niveles, que Planes empiece ya en ramas y el paso 5?». La respuesta literal:

> «Sí, aprobado»

**Esta decisión la registra.** Si una fila y el texto literal difieren, manda el texto literal. La spec 005 es la fuente del detalle de cada verificación: esta decisión dice a qué nivel va cada una, y la spec se reconcilia con ella.

| # | Tema | Elección |
| --- | --- | --- |
| 31.1 | Nivel A · **aceptación técnica privada**, antes de declarar MVP-1 (005-T109) | Se mantienen **todas** las comprobaciones de dinero, privacidad, seguridad, copias, restauración, recuperación, exportación, vuelta atrás, idempotencia y aprobación final:<br>- el **paso 5**: la etiqueta y las sondas de FR-014 y FR-015;<br>- la revisión de privacidad y seguridad (005-T080);<br>- la copia cifrada y la **restauración real** (V14, FR-061);<br>- la **sesión concentrada de FR-013** (notas del 27 de noviembre de 2026, en la decisión 30; **en `juntia-dev` desde el 1 de diciembre de 2026**, abajo);<br>- V3 (humo), V10 (exportación), V11 (recuperación) y V12 (vuelta atrás) (**antes del uso real desde el 2 de diciembre de 2026**, precisión abajo);<br>- FR-068 (idempotencia) y FR-082 (aprobación final de los dos, sin fallos críticos abiertos).<br>También las obligaciones de **FR-002, FR-066 y FR-067**, incluidos el borrado autorizado de las cuentas de prueba de FR-013 y la copia cifrada nueva posterior (nota del 27 de noviembre de 2026; **sin objeto desde el 1 de diciembre de 2026**, porque ya no hay cuentas de prueba en producción), la **cadencia semanal de copias** (FR-062; **antes del uso real desde el 2 de diciembre de 2026**, precisión abajo) y las **guardias de migraciones** (FR-065). Lo automatizado del paso 4 (CI, barrido y laboratorio) ya está cerrado sobre el candidato y no cambia.<br>**Precisión del 1 de diciembre de 2026** (abajo): la copia con gpg (005-T079), la restauración real (V14, FR-061, SC-009) y la copia cifrada posterior al borrado salen del nivel A y pasan a la **condición previa al uso con datos reales** |
| 31.2 | V3 ampliado | **En V3 se añade** una comprobación funcional breve en el iPhone de cada fundador, que cubre lo que WebKit no ejecuta (FR-070):<br>- anotar con el **teclado nativo**;<br>- que el **importe no se pierda al girar** el teléfono;<br>- el **gesto de la pila de metas**.<br>No sustituye V4 ni V6, que pasan completas al nivel B |
| 31.3 | Nivel B · **validación por uso real** | Es el periodo aplazado por la 30.6: empieza cuando Planes, Recurrentes y calendario y el Presupuesto integral v1 estén aceptados y en producción, con todas sus reglas (24.10, 25.5, 30.6 y 30.7). **Enmienda del 2 de diciembre de 2026 (decisión 32):** el uso con datos reales y el nivel B empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes. **Se le incorporan** las comprobaciones completas de:<br>- **V4**, teclado nativo y safe areas (FR-044);<br>- **V6**, el back-swipe de iOS frente al cierre de la meta inmersiva (FR-070);<br>- **V7**, US-12 con mediana < 10 s (FR-055, SC-007);<br>- **V8**, el tema entre dispositivos (FR-072).<br>Las ejecutan los fundadores durante el periodo, y el gestor las registra con el resultado del periodo |
| 31.4 | Nivel C · **gate de apertura al público** | Solo si algún día los fundadores deciden abrir Juntia a terceros. Se trasladan aquí:<br>- la **matriz visual final de S1–S5** (V2, SC-010), con lo que la acompaña: la aprobación en pantalla de los `[P]` (FR-033), el recorrido humano de los criterios del handoff (FR-034) y las partes humanas de FR-031, FR-045 y FR-046;<br>- **V5**, VoiceOver y contraste en dispositivo (FR-070);<br>- **V9**, el CLS en iPhone con el Mac prestado (FR-071; 005-T075, T087 y T088);<br>- **Android real**: la excepción de la 19.2 y la 24.6, cuya revalidación ya era condición de abrir la app a un tercero.<br>Se suman a los requisitos públicos que ya existían: la eliminación de cuenta en la interfaz, los términos legales y la revisión legal, el correo propio, la apertura del registro y la enumeración por la API de Auth (24.8; 16.16; 005 FR-067). Las ejecutan los fundadores cuando decidan abrir; el gestor prepara y registra |
| 31.5 | Reglas del reparto | **Ninguna comprobación aplazada se marca como superada.** Cada una queda con su destino (B o C), su condición de ejecución y su responsable. En el inventario de FR-002 de la 005, una fila trasladada queda en el estado **«TRASLADADA (decisión 31) a B»** o **«… a C»**, con su condición y su responsable: no cuenta como «abierta» para la declaración, y tampoco como salida real. **No se eliminan** pruebas automatizadas, guardias de seguridad ni estándares de calidad para las funcionalidades siguientes |
| 31.6 | Qué es la declaración de MVP-1 | Una **aceptación técnica para uso privado** de los dos fundadores. **No autoriza a abrir Juntia al público**: eso exige el nivel C completo y una decisión expresa de los fundadores. El PR de declaración (005-T109) lo deja escrito, junto con lo que sigue pendiente en B y en C |
| 31.7 | Inicio de Planes | **Planes (spec 006) empieza ya**, en ramas de desarrollo y PR con revisión adversarial. **Los merges de código y los despliegues de Planes esperan a la declaración técnica (005-T109)**, para no mezclar candidatos. Los PR solo de documentos de Planes (su Plan y sus Tasks) **se pueden mergear antes** (precisión de los fundadores, abajo). Enmienda el punto de las decisiones 27 y 28.18 que ataba el **inicio** de la implementación de Planes a la declaración (notas allí). **N-8 sigue:** Planes es la única spec en implementación. Las demás condiciones de la 28.18 y la 28.19, la precedencia de Planes y los gates independientes de cada spec no cambian. Recurrentes sigue sin implementarse antes de que Planes esté aceptada (29; 28.18, condición 6) |
| 31.8 | Paso 5 | La etiqueta del paso 5 corresponde al candidato **`2a99a3e`**. Si los PR documentales cambian el SHA de `main`, se **acredita la equivalencia** del despliegue: el SHA desplegado y `2a99a3e` solo difieren en documentos, sin ningún cambio de código, configuración, migraciones ni pruebas, y se registra la lista de archivos (005-T076). **Precisión de la revisión del PR #124 (F123-7):** Vercel despliega cada merge a `main`, también los documentales. Por eso, **antes de cada verificación en producción** del nivel A, se registra el **SHA servido** y su equivalencia con `2a99a3e`, y **no se mergea nada** en `main` durante las sesiones que lo requieren: la sesión concentrada de FR-013 con su revisión, la vuelta atrás (V12) y la copia y restauración real (V14) |

**Precisiones de los fundadores del 29 y 30 de noviembre de 2026.** El PR de esta decisión (#123) se mergeó (`69c3f82`) con dos puntos sin decidir y antes de la revisión adversarial, que se hace a posteriori junto con el PR que registra estas precisiones. El gestor les preguntó por los dos y transmitió sus respuestas literales:

1. **FR-032, la medición de F02 en iPhone (V1; 005-T004, T005 y T070), pasa al nivel B**, la validación por uso real. Respondían a la recomendación del redactor de pasarla a B junto con V7, porque es otra medición de tiempos en el iPhone de cada fundador. La respuesta literal:

   > «eso úede quedar para despues cunado salga planes y pleaneacion»

   Se separan diagnóstico, clasificación y ejecución (revisión del PR #124, F124-2): durante el periodo se mide y se recoge el juicio de cada fundador; si la mediana supera 1 s o un fundador lo juzga un defecto, se clasifica. Un fallo crítico activa T096 y el reinicio (25.5). Uno no crítico se registra y se corrige **fuera del periodo congelado**, en un PR B posterior, con T070 después. El umbral de 1 s no cambia.

2. **Los PR solo de documentos de Planes** (el Plan y las Tasks de la 006) **se pueden mergear antes de la declaración técnica**. Lo que espera a 005-T109 son solo los **merges de código** y los **despliegues** de Planes. La pregunta: «¿el Plan y las Tasks de Planes, que son solo documentos, se pueden mergear ya, y solo esperan el código y los despliegues?». La respuesta literal:

   > «si»

Con esto, los gates de Plan y Tasks de Planes (ADR-012 §3.1) se cierran con el merge de sus PR documentales, como cualquier gate, y la implementación en ramas parte de esos gates mergeados. Esos PR no cambian el código del candidato. Vercel sí despliega cada merge a `main`, también los documentales, así que se aplica la regla de 31.8 sobre el SHA servido. *Constancia:* hasta estas precisiones, FR-032 quedaba sin destino y seguía exigida para la aceptación técnica, y regía la lectura literal de 31.7: ningún merge de Planes antes de T109.

**Teclado físico y foco a 1440 se quedan en el nivel C** (30 de noviembre de 2026). La revisión adversarial del PR #124 recomendó, sin que fuera bloqueante, conservar en el humo del nivel A una comprobación breve de teclado físico y retorno del foco a 1440. El gestor lo preguntó, y los fundadores respondieron, literal: «No, dejemos la comprobación manual de teclado físico y retorno del foco a 1440 px en el nivel C. La cobertura automatizada del paso 4b es suficiente para la aceptación técnica privada. Mantener las pruebas automatizadas y la obligación de corregir cualquier fallo crítico de accesibilidad que se detecte durante el uso real. No añadir más verificaciones manuales al nivel A. Continuar con la reconciliación del #124 y con Planes en paralelo.» **La recomendación no se adopta:** el nivel A no gana ninguna verificación manual.

**Precisión de los fundadores del 1 de diciembre de 2026: la copia y la restauración real, antes del uso con datos reales.** Alejandro preguntó qué faltaba para declarar MVP-1. Su texto, literal:

> «q falta para declarar mvp 1 crei q ya habaimaos pasado eso lo de la copia no es necesario porq no hay nada aun en prod o lo q hay se puede perder aun no hemos empezado a usarla puiedes es emepzar la sesion concentrada y con eso cerramos mvp 1»

El gestor les propuso «moverla [la copia cifrada y la restauración real] a "antes de empezar a usarla con datos reales", no eliminarla. Su valor es demostrar que la restauración funciona antes de confiarle datos». La respuesta literal:

> «si dale»

Queda así:

- **Salen del nivel A** y pasan a una **condición previa al uso con datos reales**:
  - la copia con gpg de 005-T079;
  - la restauración real (005-T097, V14; FR-061, SC-009);
  - la copia cifrada posterior al borrado de las cuentas de prueba (005-T099a). *(Sin objeto por la segunda precisión, abajo: ya no hay borrado.)*
- **La condición:** antes de que los fundadores metan datos reales en producción. Hoy coincide con el inicio de la validación por uso real (30.6). Es precondición de abrir ese periodo (005-T094). Si los fundadores empezaran a usar Juntia con datos reales antes, se haría antes de ese primer uso. Es la misma regla que ya fijaba la 19.3: sin la salida de la copia y la restauración, no se anota ningún dato real.
- **Responsables:** los mismos. El fundador con gpg hace la copia y la restauración en su equipo, con el gestor acompañando sin ver la contraseña (19.3).
- **No se eliminan ni se marcan como superadas** (31.5). Quedan con ese destino, esa condición y esos responsables.
- **El PR de declaración** (005-T109) deja escrito que la restauración real sigue pendiente antes del uso con datos reales.

**Lo que no cambia:**

- el ensayo de restauración en CI (paso 4, ya en verde);
- la sesión concentrada de FR-013;
- V3, V10, V11 y V12;
- FR-068 y FR-082;
- el borrado de las cuentas de prueba (005-T099a), con la **copia del mismo día que exige su procedimiento** (`specs/005-gate-mvp-1/contracts/account-deletion.md` §3, campo `backup`). Esa copia es parte de FR-067, no de V14. *(Sin objeto por la segunda precisión, abajo: sin cuentas de prueba en producción no hay borrado ni esa copia.)*;
- la regla escrita de copias de la 24.9 y FR-062: semanal, una antes de cada migración y pérdida máxima de 7 días;
- la guardia de FR-065: una copia y el «sí» de un fundador antes de cada migración de producción.

**Pendiente de precisión.** *Resuelto por la ratificación de los fundadores del 1 de diciembre de 2026 (abajo); lo que sigue queda como constancia.*

1. **La mitad de FR-015** sigue siendo del paso 5 (nivel A, 31.1): que las migraciones de producción coinciden una a una con las del repositorio. Hoy esa comprobación la hace `scripts/backup.sh` al empezar la copia de T079, y el repositorio no tiene otra comprobación de solo lectura. Con T079 fuera del nivel A, hace falta decidir cómo se acredita. Las opciones:
   - (a) hacer T079 igualmente antes de declarar, solo para esa comprobación;
   - (b) una comparación de solo lectura de las migraciones aplicadas con las del repositorio, con el procedimiento de migraciones.

   Recomendación del redactor: (b). **Método recomendado por la revisión del PR #131 (F131-5), pendiente del «sí» de los fundadores:** una comparación de solo lectura de `supabase_migrations.schema_migrations` de producción con las migraciones del candidato y su etiqueta `db-prod-*` (005-T078a). `backup.sh` conserva su comprobación para cuando se haga una copia. Mientras no se decida, FR-015 sigue exigida en el nivel A, sin método fijado, y no vuelve a exigir V14.
2. **Las copias semanales** de FR-062, mientras producción no tiene datos reales. La regla escrita se queda en la checklist del nivel A. Falta precisar si su ejecución empieza con el uso con datos reales. **Recomendado por la revisión del PR #131, pendiente del «sí» de los fundadores:** que las semanales empiecen con el uso con datos reales, y que la **copia previa a cada migración de producción siga siendo obligatoria** (FR-065), también la de las migraciones de Planes del #128.

**Segunda precisión de los fundadores del 1 de diciembre de 2026: la sesión concentrada de FR-013, en `juntia-dev`.** El gestor les explicó que no puede crear cuentas ni iniciar sesión en producción, y les ofreció dos caminos: que la hicieran ellos con un guion, o hacerla en un entorno de prueba. La respuesta literal:

> «haz entonces la prueba en juntia dev y eso vale para cerrar mvp 1 igual es un ambiente q es igual a prod»

Queda así. Enmienda las notas del 27 de noviembre de 2026 y de la revisión del PR #118 en la decisión 30:

- **Dónde.** La sesión concentrada de FR-013 se hace en `juntia-dev`, con un **build de producción** de la app (`next build` y `next start`) contra `juntia-dev`.
- **Quién y con qué cuentas.** Un agente, con dos cuentas de prueba que crea él mismo, como la corrida delegada del PR #104. Usa `juntia-dev` con sus guardias y con un solo agente a la vez (decisión 18).
- **Qué se revisa.** Los **registros del servidor de la app**: stdout y stderr del proceso `next start` en ejecución, no la salida de `next build` (revisión del PR #131, F131-13), por bloques mientras se ejecuta la sesión, con las mismas búsquedas: importes, comercios, notas y tokens.
- **Qué se registra.** El commit construido, la ventana de cada bloque y que cubren la sesión entera, las operaciones y los errores controlados, las búsquedas con sus recuentos y el resultado: **PASS, FAIL o NO VERIFICADO**. Nunca líneas sensibles.
- **Precisión honesta.** Esta revisión **no cubre las líneas propias de la plataforma Vercel en producción**. Verifica qué escribe la app en sus registros, que es el objeto de FR-013. **No se presenta como una revisión de los registros de Vercel de producción.**
- **Consecuencia.** Las cuentas de prueba ya no están en producción. Por eso **005-T099a**, su borrado con FR-067 y los custodios, **queda sin objeto**, y también la comprobación previa de los custodios. Se dejan como constancia. Esa comprobación ya se había hecho en solo lectura: el procedimiento no admitía custodios ni podía ejecutarse en producción. Ya no hace falta.
- **Lo que no cambia:**
  - la revisión repetida de los registros durante los 7 días de la validación por uso real (30.6) **sigue en producción**, con las reglas de retención de la decisión 30;
  - V3, V10, V11 y V12 **siguen en producción**;
  - las otras dos partes de FR-013: sin analítica, y errores sin importes ni notas (T080 y la red de V3).

**Ratificación de los fundadores del 1 de diciembre de 2026: FR-015, copias, V3 y FR-013 en `juntia-dev`.** La revisión adversarial del PR #131 dio el GO técnico a tres propuestas, sujeto a que los fundadores las ratificaran: FR-015 de solo lectura, las copias semanales con el uso real y V3 con un gasto de prueba borrado, con sus precisiones. El gestor les preguntó: «¿Ratifican las tres?». La respuesta literal:

> «si las tres»

Queda así:

1. **FR-015, la mitad sobre las migraciones (005-T078a).**
   - Una consulta **de solo lectura** demuestra que las migraciones aplicadas en producción (`supabase_migrations.schema_migrations`) **coinciden exactamente** con las del candidato y su etiqueta `db-prod-*`.
   - Se registran el resultado y el SHA.
   - **Una discrepancia bloquea la aceptación técnica.**
   - No se aplica ninguna migración ni se hace ninguna copia. `backup.sh` conserva su comprobación para cuando se haga una copia.
2. **Copias.**
   - Las copias semanales (FR-062) **empiezan con el uso con datos reales**.
   - Sigue obligatoria la **copia antes de cada migración de producción** (FR-065), también la de las migraciones de Planes. **Precisión del 2 de diciembre de 2026 (decisión 32.4):** mientras producción no tenga datos reales, cada migración registra «no hay copia, lo esperado» (caso de 002-T097) tras comprobar en solo lectura que no hay datos reales; con el primer dato real, la copia es obligatoria.
   - Sigue obligatoria la **copia cifrada con restauración real** (005-T079 y V14/T097) antes de los primeros datos reales.
3. **V3, el humo de release (F131-2).**
   - Cada fundador usa **su propia cuenta en producción** y anota un gasto **exclusivamente ficticio, identificable como prueba**.
   - Se comprueba que persiste.
   - Después **se elimina** y se comprueba que no deja efectos en saldos, totales ni registros financieros activos. En Juntia, eliminar un movimiento es una anulación (`voided`): lo excluye de los agregados y **conserva su rastro de auditoría**, que es lo esperado (`docs/GLOSSARY.md`, «Anulación»).
   - Se mantienen las tres comprobaciones del iPhone de la 31.2: el teclado nativo, el giro con importe y el gesto de la pila de metas.
   - Así V3 no mete datos reales en producción antes de V14. Es la única excepción a la regla de no escribir datos de prueba en producción: un gasto ficticio por fundador, en su propia cuenta, eliminado en la misma sesión.
4. **FR-013 en `juntia-dev`** (segunda precisión).
   - Se registran el **SHA exacto** construido y las **migraciones aplicadas** en `juntia-dev`, sin ninguna de Planes.
   - El alcance y los criterios no cambian, salvo la excepción de entorno.
   - La evidencia **no se presenta** como registros de la infraestructura de producción.
   - La revisión durante los 7 días de uso real se mantiene, en producción.

*Constancia:* hasta esta ratificación, el método de T078a y el inicio de las copias semanales figuraban como «pendiente de precisión», y V3 pedía «anotar un gasto privado real».

**Aplicación a las salidas internas heredadas** (revisión adversarial del PR #131, F131-22). Con la condición de no meter datos reales antes de V14, las salidas internas heredadas que exigen movimientos reales en producción son del uso real (nivel B), y no se exigen antes de T109: **002-T103** (SC-012 de la 002), con su dependencia en 002-T105, y **003-T073** (SC-012 de la 003), con su dependencia en 003-T074. No se declaran superadas ni cambian sus criterios. Su parte técnica, registrar, editar y eliminar movimientos, repartos y liquidaciones, queda cubierta en el nivel A por la corrida del PR #104 y la sesión concentrada de FR-013 en `juntia-dev`. El juicio humano, entenderlos sin ayuda, no queda cubierto; es del nivel B.

**V10 dividida (1 de diciembre de 2026).** El gestor preguntó: «¿Dividen V10: exportar el gasto ficticio en A y la exportación con datos reales en B?». La respuesta literal:

> «Sí, dividir V10»

En el nivel A, dentro de V3, cada fundador exporta JSON y CSV antes de eliminar su gasto ficticio y comprueba que se descargan y traen ese gasto. No se crea ningún dato adicional. El bloque G de la sesión de FR-013 en `juntia-dev` acredita solo las 4 exportaciones descargadas, 0 marcas privadas de la otra cuenta y la búsqueda cruzada. El contenido por tipo lo cubren las pruebas automatizadas de exportación, salvo las liquidaciones y los retiros, que quedan como hueco explícito para el nivel B (revisión del PR #131, F131-32). La exportación completa con los datos reales de cada uno queda «TRASLADADA (decisión 31) — uso real (nivel B)»: se comprueba al empezar el uso real y no se da por superada.

**El guardado desde el iPhone, al nivel B (1 de diciembre de 2026; F131-25).** El gestor preguntó: «¿Aprueban que el guardado desde el iPhone pase al nivel B (uso real)?». La respuesta literal:

> «Sí, al nivel B»

V3 ya no guarda ningún gasto desde el iPhone: el gasto ficticio se anota, se edita y se elimina en el escritorio, con la inspección de red activa, y en el iPhone el teclado y el giro se comprueban sin guardar. El guardado de un gasto desde el iPhone queda «TRASLADADA (decisión 31) — uso real (nivel B)»: se comprueba al empezar el uso real y no se da por superado.

**FR-013: la sesión en `juntia-dev`, PASS por ratificación de los fundadores (1 de diciembre de 2026).** En la sesión de T098, seis de los siete bloques no tienen líneas en el registro del servidor. El gestor preguntó: «¿Dan por PASS FR-013, con los bloques sin líneas y la captura funcionando?». La respuesta literal:

> «Sí, PASS»

La regla de T098 «una captura vacía da NO VERIFICADO» cubre que la captura no funcione. Aquí la captura funcionó, y lo acreditan tres hechos: las 6 líneas de arranque, el error provocado del bloque B registrado en su ventana y el proceso vivo y capturado de principio a fin. Los bloques sin líneas son el resultado buscado: la app no escribió nada. El resultado de T098 es **PASS**. Sigue en el nivel B la salvedad sobre los registros de Vercel en producción, durante la revisión de los 7 días (`specs/005-gate-mvp-1/evidence.md`, «Sesión concentrada de FR-013 en `juntia-dev` (T098)»).

**004-T084, al nivel B: resuelto el 1 de diciembre de 2026.** El gestor preguntó a los fundadores cómo tratarla, y Alejandro respondió, literal:

> «Sí, al nivel B»

Se le aplica la misma regla que a 002-T103 y 003-T073. Queda «TRASLADADA (decisión 31) — uso real (nivel B)», sin declararla superada y sin cambiar sus criterios. La parte técnica queda cubierta en el nivel A por la corrida del PR #104 y la sesión concentrada de FR-013. El juicio humano con cuentas reales queda en el nivel B. La 30.7 la había dejado como entrada al gate (FR-001); esta decisión la traslada al nivel B. FR-001 sigue exigiendo el PR documental de cierre de P0-3 (004-T085, 005-T003), pero ese PR ya no espera a 004-T084: registra su traslado. *Constancia, el párrafo tal como estaba:* «**Pendiente de los fundadores (no decidido aquí).** **004-T084** (SC-012 de la 004; 005-T002) es la entrada al gate (FR-001), y la 30.7 la conserva expresamente: «sigue exigiendo una salida humana con cuentas reales como condición de entrada al gate». Exige cuentas y movimientos reales en producción, y eso choca con la primera precisión del 1 de diciembre: ningún dato real antes de V14. Hasta que los fundadores lo decidan, 004-T084 sigue como estaba.»

**Precisión de los fundadores del 2 de diciembre de 2026: las verificaciones humanas en producción, antes del uso real.** El gestor les explicó lo que faltaba del nivel A en producción: V3 con la parte A de V10, V11 y V12. Alejandro respondió, literal:

> «todas esas comprobaciones se haran despues cuando todo lo de planes y pleaneacion quede listo, no entiendes q para poder empezar a usarlo queremos eso en prod para empezar con todo los datos reales»

Queda así:

- **Pasan a «TRASLADADA (decisión 31) — antes del uso real»**, sin darse por superadas:
  - **005-T081 (V3 entero)**: el escritorio con la inspección de red, el iPhone y el gasto ficticio, con la parte A de V10 (005-T089);
  - **005-T090 (V11)**, la recuperación de acceso, con la copia del límite de envío de correos de Auth;
  - **005-T091 (V12)**, la vuelta atrás de un despliegue.
- **Condición:** se hacen antes del primer dato real en producción, cuando Planes y la planeación estén en producción, con la condición de la 30.6. Junto con la copia y la restauración real (T079, V14), son la condición previa al uso con datos reales.
- **Responsables:** los mismos.
- **Consecuencia:** la aceptación técnica (005-T109) **ya no depende** de ellas. El nivel A queda con lo que ya está hecho o es de lectura: el CI del candidato (paso 4); el paso 5 (la etiqueta y las sondas de FR-014 y FR-015, incluida T078a); la revisión de privacidad y seguridad (T080); la sesión de FR-013 en `juntia-dev` (T098); la tabla de idempotencia (T099); la parte A de T092; la excepción de Android (T102); la lista de MVP-2 (T101); el PR C; y la aprobación de los dos (FR-082).
- **Por coherencia, por jerarquía y sin decisión nueva:**
  - la **cadencia semanal de copias** de FR-062, que escribe T097, también pasa a antes del uso real, como ya preveía la ratificación del 1 de diciembre («copias semanales desde el uso con datos reales»);
  - la casilla de «Mi cuenta → Privacidad» en producción (FR-067) pasa a antes del uso real, con V3;
  - las **siete celdas de la matriz de estados de FR-041** que ningún caso `@sweep` del candidato cubre (005-T104: datos extremos en Inicio · Nosotros, Balance, Plan, Metas y la meta inmersiva, y textos largos en Inicio · Nosotros y Balance) pasan a «TRASLADADA (decisión 31) — antes del uso real», sin darse por superadas, como aplicación del mismo literal («todas esas comprobaciones»). **Confirmado por los fundadores el 2 de diciembre de 2026:** a la pregunta «¿Confirman que “todas esas comprobaciones” incluye las siete celdas de estados extremos?», Alejandro respondió, literal: «Sí, incluye». Quedan en V16 / 005-T104a. No caben en V3, que solo permite un gasto ficticio por fundador en producción: tienen su propio procedimiento, V16 de la 005, en `juntia-dev`, con datos ficticios y nunca en producción, y es precondición de 005-T094. 005-T104 cierra en el nivel A con la celda de Análisis cubierta por el barrido y estas siete trasladadas.

**Lo que esta decisión no autoriza.** No declara MVP-1, no abre Juntia al público, no autoriza ningún merge de código ni despliegue de Planes antes de T109, ni código, migraciones o despliegues fuera de los que ya autorizan las decisiones 30 y 31. No cambia ningún umbral ni ninguna prueba automatizada. No cierra ningún `[V]` y no convierte en superada ninguna verificación trasladada.

**Lo que no cambia.** Lo de la decisión 30 que esta no enmienda: la excepción de 30.2 y sus ampliaciones, la 30.6 como condición de inicio del nivel B, la 30.7, la sesión concentrada de FR-013 (en `juntia-dev` desde la segunda precisión del 1 de diciembre de 2026) y la eliminación de sus cuentas de prueba (sin objeto desde entonces), y la excepción a T074 para el PR #121. Tampoco cambian la 24.9, la 25.5, las decisiones 26 a 29 salvo lo dicho en 31.7, DEC-R01, DEC-R17, DEC-G04 ni la navegación de §15.3.

#### Decisión 32: datos reales y nivel B después de los cuatro bloques de planificación financiera

Los fundadores la tomaron el 2 de diciembre de 2026. Alejandro, después de ver la hoja de ruta, literal:

> «1. Créditos y deudas, empezando por créditos en COP a tasa y cuota fijas. 2. Cuentas, activos y patrimonio. 3. Flujo y liquidez. 4. Proyecciones y escenarios. esto lo necesito antes del nivel B»

El gestor les preguntó, literal:

> «Para meter Créditos, Cuentas/patrimonio, Flujo y Proyecciones antes del nivel B hay un choque: el análisis aprobado (§8.3) pide observar con datos reales antes de avanzar —un ciclo mensual del Presupuesto v1 y un ciclo de saldos de Cuentas antes de Flujo y liquidez—, porque Flujo y Proyecciones se calculan sobre esos saldos reales. ¿Cómo lo resolvemos?»

Con dos opciones, tal como las transmitió el gestor:

- (a) datos reales antes y el nivel B al final;
- (b) todo antes de datos reales: ningún dato real hasta que estén los 4 bloques, y las observaciones de §8.3 se sustituyen por pruebas con datos ficticios, con más riesgo de que Flujo y Proyecciones salgan mal calibrados.

La respuesta literal, la opción (b):

> «Todo antes de datos reales»

**La copia antes de cada migración (32.4).** Durante la revisión adversarial de este PR (F135-1), el gestor preguntó, literal:

> «GPT (F135-1) dice que la copia antes de cada migración de producción (FR-065) sigue vigente aunque no haya datos reales. Hoy ustedes la saltaron para Planes por el caso válido de 002-T097. Con meses sin datos reales por delante, ¿qué regla queda?»

La opción que eligieron, tal como la transmitió el gestor, «Caso válido general»: «FR-065 sigue vigente, pero mientras producción no tenga datos reales cada migración registra «no hay copia, lo esperado» (caso de 002-T097) tras comprobar en solo lectura que no hay datos reales. Con el primer dato real, copia obligatoria». La respuesta literal:

> «Caso válido general (Recomendado)»

**SC-006 de Planes y SC-005 de Recurrentes (32.5).** En la misma revisión (F135-9), el gestor preguntó el 2 de diciembre de 2026, literal:

> «GPT encontró un círculo en la decisión 32. Planes (SC-006) pide probarse con un «plan real» y Recurrentes (SC-005) «con sus propios datos», pero ustedes decidieron que ningún dato real entra antes de que los siete bloques estén aceptados. ¿Cómo se aceptan esas dos pruebas?»

Con dos opciones, tal como las transmitió el gestor:

- «Ficticios ahora, reales en B (Recomendado)»: ustedes mismos hacen SC-006 y SC-005 con escenarios ficticios representativos para aceptar Planes y Recurrentes. La prueba con datos reales pasa a la revalidación del nivel B, como P1, K, P2 y E en la 32.3. Los criterios humanos no cambian.
- «Aceptación parcial»: Planes y Recurrentes se aceptan sin SC-006 ni SC-005, que quedan pendientes hasta el nivel B.

La respuesta literal:

> «Ficticios ahora, reales en B (Recomendado)»

**Esta decisión la registra.** Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Elección |
| --- | --- | --- |
| 32.1 | Condición de inicio del uso con datos reales y del nivel B | **Enmienda la 30.6 y la 31.3.** El uso con datos reales y el nivel B empiezan solo cuando estén **aceptados y en producción** Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios. **Ningún dato real en producción antes.** Los cuatro bloques son las specs de la 28.3 posteriores al Presupuesto integral v1; sus nombres siguen siendo provisionales y ninguna tiene número todavía (28.3 y 28.18). Siguen haciendo falta las filas de «Antes del uso con datos reales» (`specs/005-gate-mvp-1/evidence.md`; precondición de 005-T094) y el escenario humano completo de §4 (005-T092; 30.7). El resto del nivel B no cambia: sus reglas (24.10, 25.5, 30.6 y 30.7) y las comprobaciones de la 31.3. **Secuencia (F135-5):** (1) los siete bloques aceptados y desplegados en producción; (2) las verificaciones de «Antes del uso con datos reales» completas, con su fila en `specs/005-gate-mvp-1/evidence.md`; (3) el escenario humano completo de §4 (005-T092); (4) la apertura del periodo con 005-T094. «Ningún dato real antes» se refiere a los pasos 1 y 2, así que no choca con T092. **Enmendada por la 34.28** (11 de diciembre de 2026): el uso con datos reales y el nivel B empiezan cuando la 008 esté aceptada y en producción, con todas las filas de «Antes del uso con datos reales» y T092 hechos; los cuatro bloques restantes se suman con la app en uso. Este texto se conserva como constancia |
| 32.2 | Cadencia entre specs (28.3; análisis §8.3) | **Enmienda la cadencia de la 28.3.** Las observaciones con datos reales de **P1** (al menos un ciclo mensual completo de la distribución mensual) y de **K** (al menos un ciclo de actualización de saldos antes de P2) **se sustituyen por pruebas con datos ficticios**. Lo que se sustituye es la observación como **condición para avanzar** a la spec siguiente. **Riesgo aceptado:** el cálculo de Flujo y liquidez y el de Proyecciones y escenarios pueden salir poco calibrados, porque se hacen sin historial ni saldos reales. **No cambian** R (sin observación fija), D (el contraste con las referencias externas de Q15, fuera del repositorio, antes de aceptarla; 28.15) ni S (32.3). Las etiquetas de letra (P1, K, P2, E, S) son las de trabajo del análisis (28.3) |
| 32.3 | Revalidación con datos reales | La **revalidación con datos reales** de P1, K, P2 y E pasa al **nivel B**. **Estadísticas y sugerencias (S) queda fuera** de esta enmienda: necesita varios meses de historial real (DEC-R01-S; análisis §8.3), y su prioridad sigue dependiendo de la evidencia (28.3). **Precisiones de la revisión adversarial (F135-2 y F135-3), sin decisión nueva:**<br>- la validación inicial de 7 días (T095) y la **observación longitudinal** son cosas distintas. Las observaciones de P1 (un ciclo mensual completo de la distribución mensual) y de K (un ciclo de actualización de saldos, con los umbrales de Q16) **conservan su criterio original** del análisis §8.3 y se hacen con datos reales durante el uso; P2 y E, según la evidencia de K. No se reduce el criterio mensual ni se alarga el periodo de 7 días del nivel B;<br>- **salida:** `specs/005-gate-mvp-1/evidence.md`, «Revalidación con datos reales (decisión 32.3)», una fila por spec con su criterio, sus fechas y su resultado. La hacen los dos fundadores con su uso, y la registra el gestor;<br>- **clasificación**: un fallo crítico **dentro de los 7 días** sigue con la 25.5 y T096; uno que aparece **después, en la observación longitudinal**, deja la revalidación afectada (P1, K, P2 o E) pendiente hasta que se corrija y se verifique la corrección, **sin reiniciar automáticamente D4** fuera de su periodo (F135-7); lo no crítico, a la lista de MVP-2 (`docs/BACKLOG_MVP2.md`);<br>- **nunca se da por superada** porque terminen los 7 días: cada fila se cierra cuando se cumple su criterio |
| 32.4 | Las copias de producción (F135-1) | **Decidida por los fundadores el 2 de diciembre de 2026** (texto literal arriba). Se distinguen tres copias:<br>- **la semanal** (FR-062): empieza con el uso con datos reales;<br>- **la previa a cada migración de producción** (FR-065): **sigue vigente siempre**. Mientras producción no tenga datos reales, cada migración registra «no hay copia, lo esperado» (el caso válido de 002-T097), tras **comprobar en solo lectura** que no hay datos reales; esa comprobación consta en cada caso. Con el primer dato real, la copia es obligatoria;<br>- **la copia cifrada con restauración real** (005-T079 y V14/T097): antes del primer dato real |
| 32.5 | SC-006 de Planes y SC-005 de Recurrentes (F135-9) | **Decidida por los fundadores el 2 de diciembre de 2026** (texto literal arriba). Para aceptar Planes (006) y Recurrentes y calendario (007), **los dos fundadores hacen SC-006 y SC-005 con escenarios ficticios representativos**. La prueba con datos reales pasa a la **revalidación del nivel B**, igual que P1, K, P2 y E en la 32.3, con la misma salida, el mismo registro y la misma clasificación. **Los criterios humanos no cambian:** el texto de SC-006 y SC-005 en sus specs se conserva, con una nota de enmienda |

**Lo que no cambia.**
- El orden de la 28.3 y la regla de N-8 (28.18): como máximo una spec en implementación y una en documentación activa.
- Las revisiones adversariales y los gates de cada spec.
- La privacidad (28.11).
- FR-065: la copia previa a cada migración de producción sigue vigente, con el caso válido de la 32.4 mientras no haya datos reales.

**Lo que esta decisión no autoriza.** No abre ninguna spec, no les asigna números ni escribe ningún ADR. No autoriza código, migraciones ni despliegues fuera de lo que ya permiten las reglas vigentes. No rebaja ningún criterio de aceptación, verificación humana ni revisión adversarial, y no da por superada ninguna verificación de antes del uso con datos reales, del nivel B ni del nivel C.

#### Decisión 33: navegación fluida, caché de cliente del router de 30 s (ADR-020)

Los fundadores la tomaron el 4 de diciembre de 2026, tras su queja de que el Skeleton aparecía en cada cambio de pantalla y el diagnóstico medido de ese día (ADR-020, «Contexto»). Aprobaron la opción A como solución inicial, en un PR separado y con su ADR, y aceptaron `experimental.staleTimes`. Pusieron como garantías obligatorias: invalidación inmediata tras las escrituras propias; ningún dato reutilizado entre sesiones, cuentas o parejas; operaciones de dinero validadas contra el estado del servidor; y dejar escrito que los 30 s son reutilización de la caché al navegar, no sincronización en tiempo real. Lo anterior es un resumen del gestor. Del texto de los fundadores se conserva literal **solo este fragmento**, el final:

> No introducir Realtime, polling, nuevas dependencias ni Suspense por secciones sin aprobación previa. No interferir con A1 ni modificar su alcance. La aprobación de producto para la solución inicial está concedida, sujeta a revisión adversarial antes del merge.

Ese mismo día pidieron evaluar, solo como diagnóstico, Cache Components, Partial Prefetching, `use cache: private`, `cacheLife`, el Navigation Inspector, `instant()` de `@next/playwright` y las skills oficiales, sin activar nada, actualizar Next ni añadir dependencias.

**Esta decisión la registra.**

| # | Tema | Elección |
| --- | --- | --- |
| 33.1 | La solución | **`experimental.staleTimes.dynamic: 30`** en `next.config.ts`: volver a una pantalla ya vista en los 30 s siguientes la reutiliza desde la caché de cliente, sin petición al servidor ni Skeleton. La primera visita, el cambio Yo ⇄ Nosotros y la vuelta pasados 30 s siguen yendo al servidor. **ADR-020, Aceptado** el 5 de diciembre de 2026 |
| 33.2 | Revisión y gate | PR #144, cuatro rondas de revisión adversarial (F144-1 a F144-6, G3 y la fecha a medianoche), **GO definitivo** sobre `e4985f6` y gate completo en verde sobre ese HEAD ([run 47471212889](https://github.com/flashwp3-ctrl/juntia/actions/runs/47471212889)), con las pruebas de la caché dentro de las specs E2E 1–3, que el selector de CI corre siempre. Fusionado el 5 de diciembre de 2026 (`051d652`) |
| 33.3 | Lo que el PR tuvo que cambiar además de la configuración | Las cinco acciones de «Comprobar estado» que no invalidaban ahora lo hacen al recuperar una escritura completada. Las hojas de Anotar, aportar, retirar y liquidar fijan su fecha al abrirse (`openedToday`), porque la pantalla que las abre puede venir de la caché. Sin cambios en SQL, RLS ni reglas de dinero. **Regla para el código nuevo** (ADR-020, G1): toda escritura es una Server Action que invalida con resultado `ok` y al recuperar `completed` |
| 33.4 | Límites que quedan escritos (ADR-020, G2 y G4) | Lo **local** se invalida en el acto: cerrar sesión, otra cuenta, Yo/Nosotros y unirse a una pareja. Lo **remoto** no lo detecta la caché: un gasto de la pareja desde otro teléfono, perder la pareja o una sesión revocada en otro dispositivo. Esto último ya existía: el proxy usa `getClaims()`, que acepta el JWT hasta que vence. Una pantalla abierta no se refresca sola. La futura disolución de pareja debe revisar ADR-020 antes de implementarse |
| 33.5 | Lo evaluado y no adoptado | **Cache Components**, Partial Prefetching, `use cache: private` y Activity se **evaluaron como diagnóstico y no se adoptaron**. Hoy obligarían a quitar `force-dynamic` y a poner Suspense en cada sección (excluido arriba), sin resolver la frescura. Adoptar cualquiera de ellas necesita una decisión posterior de los fundadores; esta fila no fija cómo ni cuándo. No se instalaron `@next/playwright` ni las skills |
| 33.6 | Lo que ya existía y la evolución | `AnnotateProvider` ya llama a `router.refresh()` al volver a ser visible el documento (Q16). Así trae lo que anotó la pareja, pero también vacía la caché de las demás rutas. **Optimizarlo** (por ejemplo, un mínimo de tiempo oculto antes de refrescar) o sincronizar mientras los dos miran la misma pantalla son pasos aparte, cada uno con su aprobación y su gate (ADR-020, «Evolución») |

**Lo que no cambia.** Las reglas de dinero, la privacidad (F44-1, 28.11), la autenticación, la navegación de §15.3 y los umbrales de §15.7.

**Lo que esta decisión no autoriza.** Ni Realtime, ni polling, ni Suspense por secciones, ni Cache Components, ni subir los 30 s, ni cambiar el refresco al recuperar la visibilidad: cada uno necesita una aprobación previa de los fundadores y su propio gate.

#### Decisión 34: Presupuesto integral v1, alcance y Clarify de la spec 008

Los fundadores decidieron el alcance del Presupuesto integral v1 el 9 de diciembre de 2026, respondiendo doce preguntas (P-1 a P-12) de un informe de conciliación previo a la spec, fuera del repo. Ese mismo día, después de `/speckit-specify` y de la revisión adversarial del gestor sobre la spec (NO-GO acotado, I1–I4 y M1–M8, resuelto en `fc2405a`), Alejandro respondió las cinco marcas `[NEEDS CLARIFICATION]` de la spec. El gestor transmitió su texto a la sesión de la spec. La spec es `specs/008-presupuesto-integral/spec.md` (PR #170, en borrador), abierta con el procedimiento de spec nueva de ADR-012 (`[V]` 4, condición 6). Es la spec en documentación activa (28.18). Tras la ronda 1 de GPT sobre el PR (`0e160b1`), Alejandro respondió ese mismo día dos aclaraciones más (34.13 y 34.14). El 9 de diciembre de 2026, hora de Bogotá (ya el 10 en UTC), respondió las nueve preguntas de producto que dejó abiertas ADR-021 (PR #172), con un solo literal para las nueve (34.15 a 34.23). **Esta decisión las registra.**

| # | Tema | Elección |
| --- | --- | --- |
| 34.1 | Yo y Nosotros (P-1) | Literal: «Yo y Nosotros (Recomendado)». Cada persona tiene su distribución en Yo. En Nosotros se reparte lo que cada uno declara en su Yo para el destino «Lo de Nosotros», visto **por persona**, nunca el ingreso del que sale. La cifra es declarada, no se valida contra la base privada ni se deriva de ella, y nada de Nosotros depende de esa base. No es un ingreso, ni un movimiento, ni una transferencia; no entra en Balance, `net_owed` ni ninguna métrica de §5.1 (28.9, 28.11). Las condiciones están en la spec (FR-020 a FR-027) y las fija la sección de privacidad de ADR-021 |
| 34.2 | La base del mes (P-2) | Literal: «Lo escribo yo (Recomendado)». La base la escribe la persona y se mantiene hasta que la cambia, con su fecha y un umbral de desactualización (34.8). No se deriva de las recurrencias de ingreso. Nunca se muestra ingreso previsto frente a real (29.4; ADR-017 §3) |
| 34.3 | Presupuestos por categoría y destinos (P-3 y P-4) | Literal: «Lista corta, aparte (Recomendado)». La distribución no suma ni muestra los presupuestos por categoría, con un enlace a ellos desde Plan; la 22.7 y la 22.8 quedan intactas. Lista cerrada de destinos: día a día, compromisos recurrentes, provisiones, metas, «Lo de Nosotros» (en Yo) y «otro», con nombre propio. Los viajes se ahorran con metas; los abonos a deudas van a «otro» hasta Créditos y deudas; un plan (ADR-015) no es un destino |
| 34.4 | Lo comprometido (P-5) | Literal: «No, enlace a Recurrentes (Recomendado)». La distribución usa solo lo asignado y lo real; lo que está por confirmar se ve en Recurrentes. **No se toca ADR-017 ni se enmienda la 29.4** |
| 34.5 | Meses futuros (P-6) | Literales: «Hasta 12 meses (Recomendado)» y «Se repite + ajustes (Recomendado)». Horizonte de 12 meses, calibrable. La distribución vigente se repite cada mes hasta que se cambia, y cada mes futuro puede tener su ajuste, que gana solo en ese mes. Cambiar la vigente a mitad de mes rige desde el mes en curso y conserva los ajustes futuros. Los meses pasados no cambian. Es un modelo propio de la capa nueva, no la regla de la 22.7 |
| 34.6 | Provisiones, metas compartidas, «Sin asignar», fondo de emergencia, Inicio y edición de Nosotros (P-7 a P-12) | Literal: «Sí, las seis (Recomendado)»:<br>- **P-7**: una provisión es una meta normal, con su fecha, que la persona marca como «provisión» en su distribución; la marca vive en la distribución y Metas, su ledger y ADR-010 no cambian;<br>- **P-8**: en Nosotros se ve lo asignado a una meta compartida, declarado ahí y nunca derivado de lo programado, y los aportes reales con autor; lo que cada uno programa solo se ve en su Yo (ADR-018 §5);<br>- **P-9**: «Sin asignar», con una nota fija de que no es dinero disponible; asignar de más se dice en tono neutro (DEC-R17);<br>- **P-10**: sin cobertura teórica del fondo de emergencia en v1; llega con Flujo y liquidez;<br>- **P-11**: Inicio no cambia; la distribución vive en Plan (28.8);<br>- **P-12**: cualquiera de los dos edita la distribución de Nosotros, sin segunda aprobación, con autor, fecha, versión e historial, y con aviso, sin sobrescritura silenciosa, si el otro la cambió a la vez (§15.5); lo que cada uno declara para lo común solo lo cambia su dueño |
| 34.7 | La base propia de un ajuste (Clarify C-1, FR-012) | Literal: «Sí, solo ese mes (Recomendado)». El ajuste de un mes puede tener su propia base, solo para ese mes: el mes con prima la reparte y el siguiente vuelve a la base vigente |
| 34.8 | Umbral de desactualización de la base (Clarify C-2, FR-013) | Literal: «3 meses (Recomendado)». Valor inicial: **90 días**, calibrable con evidencia de uso (28.16). Es el umbral del tipo «base declarada» |
| 34.9 | El cero (Clarify C-3, FR-016) | Literal: «Sí, 0 es una decisión (Recomendado)». Un 0 escrito es una asignación declarada, «$0 asignado», distinta de «sin asignación» (DEC-R01) |
| 34.10 | Lo propio de lo compartido en Yo (Clarify C-4, FR-047 y FR-047a) | Literal: «En «Lo de Nosotros» (Recomendado)». En Yo, la parte propia de los gastos compartidos y el aporte propio a una meta compartida se ejecutan en «Lo de Nosotros» si la persona tiene ese destino. Si no lo tiene, la parte de los gastos va al día a día y los aportes, a metas. Una sola respuesta para dos marcas. La spec precisa, sin decisión nueva, que la parte vinculada a una instancia recurrente va a compromisos (FR-043, FR-047) y que lo ejecutado de Yo nunca sale de Yo (FR-047b) |
| 34.11 | Efecto en los ADR | **ADR-021 · Distribución mensual**, **aceptado** el 10 de diciembre de 2026 (literal: «Acepto el ADR-021 (Recomendado)»; GO documental de GPT sobre `2df98a7`, PR #172), con una sección de privacidad (34.1), el modelo de vigencia (34.5 y 34.7) y la regla de lo ejecutado (spec, FR-040 a FR-049). **ADR-017, ADR-018 y ADR-010 no llevan nota**: ninguna decisión los amplía. **La 29.4 no se enmienda.** Las notas de inventario (ADR-013, `scope.sql`, `closure.sql` y la exportación) se escriben en el Plan. Con los comps y el nombre visible aprobados el 10 de diciembre de 2026 (34.24), está todo lo previo al Plan |
| 34.12 | Qué falta antes de Plan | Lo que la spec enumera en «Lo que hace falta para pasar a Plan»: el punto 1, Clarify, queda cumplido con esta decisión, y la ronda 1 de GPT sobre el PR (#170) añadió las aclaraciones 34.13 y 34.14, que ADR-021 recoge con la regla de lo ejecutado y el modelo de vigencia. El PR de la spec se fusionó (`7494416`, gate Specify → Plan, ADR-012) y ADR-021 quedó aceptado el 10 de diciembre de 2026 (34.11), y los comps, en Yo y en Nosotros, a 390 y 1440 px, y el nombre visible «Distribución mensual» (28.7) quedaron aprobados ese mismo día (34.24). **Está todo lo previo al Plan**: spec, ADR-021, comps y nombre. Lo siguiente es el gate de Plan (ADR-012) |
| 34.13 | La meta que paga un gasto compartido en proporción distinta del reparto (C-5; revisión GPT de #170, F170-1) | Literal: «En el mismo destino (Recomendado)». En Yo, cada gasto se ejecuta en su destino por la parte de la persona (`personal_consumption`) menos el uso de **sus propios** fondos de meta en ese gasto (`goal_usage_allocations`, independiente del reparto; ADR-010), sin truncar: el destino puede quedar negativo y se dice en tono neutro. En Nosotros, `group_total` menos todo el uso de metas compartidas. La suma de los destinos de cada contexto es exactamente su `total_destinado_neto` (§15.4). «Pagado con meta» sigue como línea informativa, que no se suma. El uso de fondos ajenos pendiente no es uso de nadie hasta que se aprueba (§15.5); aprobar, rechazar, retirar el uso o anular recalculan el mes. **ADR-010 y DEC-G04 no cambian** (spec, FR-042 y FR-071) |
| 34.14 | Editar el mes en curso (C-6; revisión GPT de #170, F170-4) | Literal: «Juntia pregunta (Recomendado)». «Solo este mes» crea o edita el ajuste de este mes; «Desde este mes» cambia la vigente desde el mes en curso (34.5) y reemplaza el ajuste de este mes, si lo había, conservando los de los meses siguientes. Un mes futuro siempre se edita como ajuste (spec, FR-053a). La spec precisa, sin decisión nueva, que un ajuste es la distribución completa de su mes, que sigue ganando cuando llega al mes en curso y que, sin base propia, hereda la base vigente con su fecha (FR-052 y FR-052a) |
| 34.15 | Quitar el ajuste de un mes futuro (ADR-021, pregunta 1) | Literal, para las nueve preguntas de ADR-021 (34.15 a 34.23), el 9 de diciembre de 2026, hora de Bogotá (10 de diciembre en UTC): «Sí, las nueve (Recomendado)». Las nueve, en la opción (a). Se puede quitar el ajuste de un mes futuro con la acción «Quitar ajuste», auditada como las demás; ese mes vuelve a la vigente. Es una escritura más en ADR-021 |
| 34.16 | «Sin base» en un ajuste (ADR-021, pregunta 2) | Opción (a). Confirma lo que ya dice la spec (FR-052a), sin decisión nueva: un ajuste hereda la base de la vigente o tiene una propia, también de $0; nunca «sin base» |
| 34.17 | La primera distribución (ADR-021, pregunta 3) | Opción (a). Se crea siempre como vigente desde el mes en curso; los meses futuros se ajustan después. No hay ajuste sin vigente |
| 34.18 | Metas logradas o archivadas (ADR-021, pregunta 4) | Opción (a). No se añade una asignación nueva a una meta lograda o archivada; las que ya estaban se conservan al repetirse la vigente, con la marca de que la meta ya no está activa (spec, Edge Cases) |
| 34.19 | «Lo de Nosotros» sin pareja (ADR-021, pregunta 5) | Opción (a). El destino existe en Yo solo con pareja activa. Una cifra escrita sin pareja no existe y nunca se le enseña a una pareja posterior |
| 34.20 | La cifra de lo común y la versión de Nosotros (ADR-021, pregunta 6) | Opción (a). Un cambio de la cifra entra en el historial de Nosotros (FR-061, FR-083) pero no sube su versión ni causa conflictos; «Sin asignar» se recalcula al leer. La opción (b) no cabía en el modelo: haría bloquear Nosotros desde Yo, contra FR-022 (ADR-021 §2.2 y §6.4) |
| 34.21 | Las cifras sin distribución de Nosotros (ADR-021, pregunta 7) | Opción (a). El estado vacío de Nosotros muestra las cifras declaradas por persona, con el llamado a crearla. Los comps lo concretan |
| 34.22 | Revisar la base sin cambiar su importe (ADR-021, pregunta 8) | Opción (a). Confirmar la base renueva su fecha y quita la marca de desactualizada (FR-013). Es una escritura nueva y auditada del mismo alcance (la vigente o el ajuste), sin tocar los demás |
| 34.23 | El último mes del horizonte (ADR-021, pregunta 9) | Opción (a). El mes en curso + 12: los 12 meses siguientes al en curso (34.5; FR-050) |
| 34.24 | Comps de la 008 y nombre visible (28.7) | **Comps aprobados** el 10 de diciembre de 2026 por los fundadores, con el literal «Aprobados, con notas (Recomendado)», y **nombre visible elegido**, con el literal «Distribución mensual (Recomendado)»; el gestor transmitió su texto. Los comps son un **artifact de diseño**, ya no páginas de Claude Design: `https://claude.ai/artifact/7jf4PyxAZb8S1Jm3cPoCma`, páginas «13a Distribución 08·1–08·6» y «13b 08·7–08·12», hechos con el prompt de `specs/008-presupuesto-integral/design-prompt.md` (PR #171) a partir del artifact con el diseño actual del proyecto (I2 Bosque & Arena, sin reabrir). Pasaron cuatro rondas: la revisión de contenido del gestor (26 correcciones), la revisión visual de la sesión de diseño y dos rondas de axe. Lo que decide:<br>- **la 28.7 queda resuelta**: el nombre visible es «Distribución mensual», que entra en `docs/GLOSSARY.md`;<br>- **las notas de la aprobación** (cuatro defectos de área táctil y de rol, el contraste de los controles inactivos, un defecto heredado de la referencia en Inicio, las `[V]` de la sesión de diseño y lo que no se midió) van al Plan y a las Tasks **sin otra ronda de diseño**; están en `specs/008-presupuesto-integral/design-comps.md`;<br>- **las `[V]` siguen abiertas**: el Plan las verifica contra la spec y ADR-021, sin darlas por hechas.<br>Los comps no deciden el alcance ni cambian la spec, ADR-021 ni ninguna decisión: si difieren, mandan estos. No autoriza la implementación: lo siguiente es el gate de Plan (ADR-012) |
| 34.25 | Alcance de F-1: la medición en frío de `[V]` 8 queda diferida (riesgo residual aceptado) | **Aceptada por los dos fundadores el 10 de diciembre de 2026:** «Sí, ambos aceptamos» diferir la medición en frío de F-1 como riesgo residual aceptado. Lo que decide:<br>- **la medición en frío de F-1 queda diferida y expresamente no ejecutada**: las 1.200 medidas de conexión nueva por medida (60 por pareja y lectura en los bloques C y V) y sus cuatro comparaciones TOST, con el piso del 10 % y el techo del 30 %. No se simula, no se sustituye por otra medida y no se informa ningún resultado en frío;<br>- **motivo**: la conexión directa de `juntia-dev` solo tiene IPv6 y la red de los fundadores no tiene salida IPv6. No se contrata la dirección IPv4, no se buscan otros transportes y no se usa Supavisor para simular backends nuevos;<br>- **por qué se acepta**: Juntia es una app para los dos fundadores (decisión 31.6); la medición en caliente, la estructura (planes internos, filas examinadas y bucles, R10 punto 1) y la privacidad por construcción (ADR-021 §5) se mantienen;<br>- **qué se conserva**: la estructura de T018, la privacidad, el volumen D-8, la concurrencia de `[V]` 5, la huella ampliada de T022, el tope de 4 horas y la única repetición por resultado inconcluso. El protocolo revisado es C con 8.000 medidas en caliente y V con 12.000 (20.000 analizadas y 400 de calentamiento), L1 a L4 completas con toda su paginación, mediana y p95, bootstrap de 10.000 remuestreos, piso del 5 % y techo del 20 %, y Holm a α = 0,05 sobre las ocho comparaciones A/A de validación y, por separado, sobre las ocho A/B (research R10; tasks T015 a T022);<br>- **cuándo se recupera**: antes de abrir Juntia a terceros o de cualquier ampliación material del modelo de amenazas; hasta entonces `[V]` 8 no se da por cerrada en frío.<br>Veredicto de GPT sobre el PR #175 (`f2ad9f3`): opción 2. No es el GO del PR A (008-T043). ADR-021 §5.4 y `[V]` 8 llevan la nota |
| 34.26 | F-1: la igualdad estructural exacta pasa a diagnóstico (forma y número de planes internos, conciliación de D7.3) | **Aceptada por los dos fundadores el 10 de diciembre de 2026, hora de Bogotá (11 de diciembre en UTC):** Alejandro respondió en nombre de ambos, «Sí, ambos aceptamos»; el gestor transmitió su texto. Lo que decide:<br>- pasan a **diagnóstico no bloqueante** solo tres comparaciones entre «pocas» y «muchas»: la igualdad exacta de la **forma** de los planes internos, la del **número de planes anidados** y las **ecuaciones de conciliación exacta de D7.3**. Se siguen capturando, comparando, explicando y guardando como evidencia;<br>- **ninguna otra garantía de D7 se elimina**. Siguen bloqueando, en T018 y en el preflight de T019, con el mismo validador y la misma versión del criterio: cero accesos a las cuatro tablas de Yo; planes normales y trampa por separado, con sus cuatro controles positivos; contadores independientes completos; ningún `Seq Scan` ni índice sin condición; sondas acotadas con su condición de índice y sus límites de secuencia, comprobadas una a una; al menos un bloque por bucle; el mismo `idx_scan`; los mismos accesos a las demás tablas de la distribución, sin depender de árboles idénticos; roles, RLS, dueños, atributos y privilegios; planes completos, sin truncados; ningún timeout; respuestas públicas equivalentes, con todas las páginas; y el pgTAP de privacidad y de equivalencia;<br>- **motivo**: el primer intento de T019, sobre `6ae9440`. Con la huella idéntica, el planificador eligió otra forma para la consulta de cambios de cifra de L2 solo en «pocas», con una estimación de 1–2 filas frente a 8. Que lo causara un autoanálisis entre la revalidación 5 y T019 es una hipótesis compatible con la evidencia, no un hecho;<br>- **no se reinterpreta nada**: la revalidación 5 sigue PASS bajo D7, y el preflight de `6ae9440` sigue FAIL bajo D7. Ese intento queda como «preflight fallido; no medido; cero muestras»: no consume la corrida 1 ni T020, y la corrida 1 reutiliza sus semillas, C = 540519164 y V = 599501232;<br>- **la acompañan** el ANALYZE explícito tras la siembra y la huella en dos partes (F175-26-3): A, la identidad del candidato, y B, el entorno estadístico. No se desactivan autovacuum ni el autoanálisis, ni se fuerzan estrategias de agregación;<br>- **T019 sigue siendo obligatoria**, con su protocolo íntegro (34.25 vigente) y con P8 comprobado de nuevo por un fundador antes de empezar;<br>- **cuándo se recupera**: antes de abrir Juntia a terceros o de ampliar materialmente el modelo de amenazas.<br>Veredicto de GPT sobre el PR #175 (`6ae9440`): GO condicionado a esta decisión; F-1 sigue en NO-GO. ADR-021 §5.4 (nota arquitectónica 3), research R10 y tasks T018, T019 y T022 llevan la errata |
| 34.27 | Criterios proporcionales a un uso privado de dos personas: F-1 temporal al nivel C, revisión consolidada y proporcionalidad de las próximas specs | **Ratificada por los dos fundadores el 11 de diciembre de 2026:** Alejandro respondió en nombre de ambos, «Sí, ratificamos todo»; el gestor transmitió su texto. Propuesta del gestor tras seis revalidaciones de F-1, para un riesgo (que uno de los dos mida milisegundos para deducir el Yo del otro) que no es real para dos personas que comparten la app. Los fundadores piden priorizar el uso real **sin sacrificar la seguridad esencial, la exactitud financiera ni la calidad visual**. Lo que decide:<br>- **34.27.1 · F-1 temporal pasa al nivel C** (31.4): la verificación de canal temporal (`[V]` 8, ADR-021 §5.4; 008-T017, T018, T019, T020 y T022 en lo que se refiere a F-1) pasa al gate de apertura al público. **No se declara superada.** Se conservan **toda** su evidencia, en `specs/008-presupuesto-integral/evidence/f1/` (la falla 1, las revalidaciones 1 a 6, el preflight 1 de T019 y la corrida detenida), y el instrumento, en `tests/perf/distribution/`, listo para retomarlo. **Siguen bloqueando**, porque protegen la privacidad directa: las pgTAP de privacidad y de equivalencia (`17b`, `17d`, `17e` y el resto de T014); RLS, roles y privilegios; y que Nosotros nunca devuelva cifras de Yo. La revalidación 6 de T018 queda como evidencia de lo que se comprobó, no como gate. *Precisión del gestor del 11 de diciembre de 2026 (34.27.5), corrección de un error de la propuesta y no una decisión nueva:* T021 (`[V]` 5 dinámica: concurrencia y bloqueos de escritura entre Yo, Nosotros y las funciones de dinero) **no pasa al nivel C**: es exactitud financiera y sigue bloqueando el PR A; se ejecuta antes de marcar el PR como listo, como T014. Si T022 incluye la parte de T021, esa parte sigue. **La 34.25 y la 34.26 quedan absorbidas**: lo que diferían pasa al nivel C junto con el resto de F-1;<br>- **34.27.2 · T019 se detiene de forma controlada**, por decisión de los fundadores: no es «pasa» ni «falla»; el CSV no se abre ni se analiza, y se guardan la hora, las huellas y las semillas (`evidence/f1/run-1/`; detenida a las 05:05:34 UTC del 11 de diciembre de 2026, con 8.980 de 20.000 medidas);<br>- **34.27.3 · el PR A sigue** con T023 a T042, sin esperar a T019 ni a la parte de F-1 de T022, que pasan al nivel C; T021 sigue bloqueando el PR A y se ejecuta antes de marcarlo como listo (precisión del gestor en la 34.27.1);<br>- **34.27.4 · revisión consolidada**: GPT revisa **una vez por entregable**, sobre el candidato final del PR (código, documentación y evidencia juntos); si hay hallazgos, se corrigen en un solo push y GPT hace una ronda de verificación. **Revisiones intermedias, solo** ante un riesgo crítico (dinero, privacidad directa, seguridad o pérdida de datos) o una decisión de arquitectura nueva (ADR). Los hallazgos menores no abren ronda: van a la lista de pendientes del PR o a `docs/BACKLOG_MVP2.md`. **Se mantiene** la revisión adversarial previa del gestor, una por PR, antes de GPT;<br>- **34.27.5 · proporcionalidad para las próximas specs**. **Bloquean la aceptación** (niveles A y B): la exactitud financiera (cálculos, redondeos, invariantes, idempotencia y concurrencia de escritura, con pruebas en la base de datos y unitarias); la privacidad directa (RLS, roles y que ninguno vea lo privado del otro); la seguridad esencial (autenticación, secretos y registros sin datos sensibles); la integridad y la recuperación (migraciones reversibles o con copia, y exportación); la calidad visual y de uso a 390 y 1440 px (la dirección I2 y los estados vacíos, de error y de carga); y un rendimiento razonable, con **una alerta simple de p95**, no una medición estadística. **Pasan al nivel C** y no bloquean: los canales laterales y el endurecimiento frente a terceros, las mediciones estadísticas de rendimiento, las pruebas de carga, los laboratorios de dispositivos y la compatibilidad amplia, y las verificaciones que solo importan con usuarios desconocidos. **Cómo se aplica:** cada spec lista sus elementos de nivel C en una sección propia desde **Specify**, no después de que fallen; si un criterio no encaja claramente, decide el gestor con un fundador, sin ronda de GPT;<br>- **34.27.6 · los cuatro bloques restantes** (Créditos y deudas, Cuentas y patrimonio, Flujo y liquidez, y Proyecciones): (1) **un solo PR documental por spec**, con Specify, Plan y Tasks juntos, la revisión adversarial del gestor y **una** revisión de GPT (enmienda de ADR-012 §3.1, con su nota); (2) **un solo PR de implementación por spec**, o dos si la migración debe ir antes; (3) **Claude Design solo para patrones de pantalla nuevos**: lo demás reutiliza los primitivos y las pantallas aprobadas; (4) **pruebas**: pgTAP para el dinero y la RLS, unitarias para los cálculos, E2E solo del flujo principal (dentro del tope de seis, 28.13) y una alerta de p95 como único control de rendimiento; (5) **no cambian**: el «sí» de un fundador antes de cada escritura en producción, la copia previa a cada migración (32.4) y ningún dato real en el repo.<br>ADR-021 §5.4 (nota de enmienda), ADR-012 §3.1 (nota de enmienda), `specs/008-presupuesto-integral/tasks.md` (T017 a T020 y la parte de F-1 de T022 al nivel C; T021 sigue bloqueando) y §15.1 llevan la nota |
| 34.28 | Uso real después de la 008 (enmienda de la 32.1) | **Ratificada por los dos fundadores el 11 de diciembre de 2026:** Alejandro respondió en nombre de ambos, «Sí, ratificamos todo»; el gestor transmitió su texto. (34.27.7 de la propuesta). **Enmienda la 32.1** y la línea de §15.1 que la repite. El uso con datos reales y el nivel B empiezan cuando el **Presupuesto integral v1 (008)** esté **aceptado y en producción**, en lugar de esperar los siete bloques. **Solo cambia la condición de los bloques** (la 008 en lugar de los siete). Antes del primer dato real siguen exigiéndose, sin quitar ninguna:<br>- **todas las filas** de la tabla «Antes del uso con datos reales» (`specs/005-gate-mvp-1/evidence.md`), incluidas V3 con la parte A de V10, «Mi cuenta → Privacidad» (FR-067) y V16;<br>- el **escenario humano completo de §4 (005-T092)**.<br>*Precisión del gestor del 11 de diciembre de 2026 (34.27.5):* la lista de seis filas de la propuesta era ilustrativa; la revisión de registros de FR-013 sigue en el nivel B, donde está.<br>Créditos y deudas, Cuentas y patrimonio, Flujo y liquidez, y Proyecciones **se suman con la app ya en uso**. **Ventaja:** el uso empieza semanas antes, y la observación P1 (un ciclo mensual real de la distribución) llega antes. **Costo:** desde el primer dato real, **cada migración de producción exige copia previa real** (32.4) y verificación de vuelta atrás, y las cuatro specs se construyen con datos reales ya presentes, con más cuidado en las migraciones. **Riesgo aceptado:** las cifras de Flujo y de Proyecciones no existirán durante las primeras semanas de uso. La observación de P1 con datos reales ya es parte de la revalidación del nivel B (32.3) y empieza sola con el uso real; **la 32.2 no se enmienda**. *Constancia:* el texto de la 32.1 se conserva tal como se decidió el 2 de diciembre de 2026, con su nota de enmienda |

**Lo que no cambia.** Los presupuestos por categoría (22.7 y 22.8), Metas y su ledger, las recurrencias (ADR-016, ADR-017 y ADR-018), las métricas de §5.1, DEC-G04, la navegación de §15.3, Inicio y el tope de specs E2E (28.13): la spec no añade ninguna spec E2E.

**Lo que esta decisión no autoriza.** Ni implementar, ni migrar, ni desplegar nada de la 008 antes de los gates de ADR-012. Tampoco el uso con datos reales, que sigue rigiéndose por la 32.1: este es el tercero de los siete bloques. **Enmienda del 11 de diciembre de 2026 (34.28):** con la 008 aceptada y en producción, y todas las filas de «Antes del uso con datos reales» y T092 hechos, empieza el uso con datos reales.

#### Decisión 35: Créditos y deudas, Clarify de la spec 009 y ADR-022

Los fundadores respondieron el 11 de diciembre de 2026 las ocho preguntas de Clarify de la spec 009 · Créditos y deudas (C-1 a C-8; `specs/009-creditos-deudas/spec.md`, «Session 2026-12-11 · Clarify»). Alejandro respondió en nombre de los dos, con un solo literal para las ocho: «Sí, todas (a)»; el gestor transmitió su texto. Las ocho, en la opción (a). La spec, ADR-022, el Plan y las Tasks van en un solo PR documental (34.27.6).

| # | Tema | Elección |
| --- | --- | --- |
| 35.1 | Cómo cuenta el dinero que va a un crédito (C-1, FR-060) | La cuota sigue siendo un gasto real completo (28.10) y **ninguna métrica cambia**: `gasto_consumo`, DEC-G04, presupuestos, Balance, Análisis y la distribución. Los abonos extraordinarios son eventos del crédito, no gastos, y no entran en el consumo. Las cuotas históricas no se reclasifican; solo se vinculan para mostrarse. Sacar el capital de la cuota del consumo queda para Cuentas y patrimonio (ADR-f) |
| 35.2 | Qué es una deuda en v1 (C-2, FR-002) | Solo préstamos con tasa fija y cuota fija (hipotecario, vehículo, libre inversión, personal), con tasa 0 permitida. La cuota inicial a una constructora sigue como recurrencia (007); las deudas informales sin tabla no son créditos en v1 |
| 35.3 | Créditos de Nosotros (C-3, FR-070, FR-075, FR-076) | Cada crédito es de Yo **o** de Nosotros desde que se crea, como las metas, sin conversión en v1. La responsabilidad acordada por persona (por defecto 50/50) es **solo informativa**: nunca crea deuda en Balance ni cambia la titularidad legal. Los abonos llevan autor y no la cambian |
| 35.4 | El saldo (C-4, FR-040, FR-043, FR-044) | Juntia lo calcula. Además, el saldo del extracto con su fecha, con la diferencia a la vista y la opción de tomarlo como punto de partida. Un crédito en curso se registra desde el saldo de hoy o desde el desembolso. El saldo del extracto se desactualiza a los **3 meses** (90 días), calibrable (28.16) |
| 35.5 | La cuota y los seguros (C-5, FR-050, FR-055) | Manda la cuota del banco. Juntia separa interés y capital y avisa sin bloquear si no cuadra más allá de una tolerancia (35.10). Seguros y cargos son un importe fijo mensual declarado, editable con fecha |
| 35.6 | Simulador (C-6, FR-080) | Entra en v1, para un solo crédito: abono único o mensual, plazo frente a cuota, intereses que se dejarían de pagar y fecha estimada, en copy condicional. **No se guarda**; guardar escenarios es de Proyecciones (28.12) |
| 35.7 | Distribución mensual (C-7, FR-063) | Nada cambia: los abonos planeados van a «otro» y la cuota entra completa en compromisos. **ADR-021 no se toca.** **Resuelve la 34.3**: donde dice que los abonos a deudas van a «otro» «hasta Créditos y deudas», queda **de forma permanente**, salvo una decisión futura (por ejemplo, con Flujo y liquidez) |
| 35.8 | Navegación (C-8, FR-003) | «Créditos», ruta hija de Plan (`/plan/creditos`), como Recurrentes y la Distribución mensual (28.8). **Inicio no cambia**; la navegación no gana destinos (§15.3) |
| 35.9 | ADR-022 · Créditos y amortización | **Aceptado** el 11 de diciembre de 2026; propuesto el 11 de diciembre de 2026, en el PR documental de la spec 009 (#178). Es el ADR-e del análisis. Fija: una capa fuera de `transactions`; un cálculo puro, versionado y sin flotantes, con la tasa E.A. llevada a mensual a escala 10^18 y truncada; interés redondeado al peso; la última cuota absorbe el residuo; tope de 480 cuotas; eventos de solo inserción; validación decisiva de la tabla completa en la base (enmienda del §5 tras la revisión de GPT, F178-01), con la idempotencia antes que cualquier validación; dueño XOR pareja; simulador sin guardar, y el contrato de salida para Cuentas, Flujo y Proyecciones. **Aceptación: 11 dic 2026**, con el GO definitivo de GPT sobre el PR #178 (HEAD `7a2f3c4`), en el mismo PR y antes de su merge. |
| 35.10 | Las tres propuestas `[P]` de ADR-022 y la tolerancia del contraste externo | **Aceptadas por los dos fundadores el 11 de diciembre de 2026.** Literal: «Sí, aceptamos»; Alejandro respondió en nombre de ambos y el gestor transmitió su texto. Abarca:<br>- **(i) Día de pago** del 1 al 31: en un mes sin ese día, la cuota cae el último día, y el mes siguiente vuelve al día declarado (ADR-022 §2).<br>- **(ii) Sin prorrateo por días**: un abono reduce el interés desde la cuota siguiente, y el simulador lo declara como supuesto (ADR-022 §4 y §9).<br>- **(iii) Aviso de cuota** cuando la diferencia pasa de `máx($100; 0,05 % de cuota_ci)`. El aviso **nunca bloquea** (ADR-022 §3.7).<br>- **Contraste externo** (28.15): tolerancia de **≤ $5 por cuota**, en interés y en capital de cada fila (ADR-022, «Evidencia»).<br>ADR-022 quedó **Aceptado** el 11 de diciembre de 2026 (35.9). |

**Lo que no cambia.** Las métricas de §5.1, DEC-G04, los presupuestos por categoría, Metas y su ledger, las recurrencias (ADR-016 y ADR-017), la Distribución mensual (ADR-021), Inicio, la navegación de §15.3 y el tope de specs E2E (28.13): la spec no añade ninguna spec E2E; su caso entra en `budgets.e2e.ts`.

**Lo que esta decisión no autoriza.** Ni implementar, ni migrar, ni desplegar nada de la 009 antes del merge de su PR documental y de la aceptación de ADR-022 (ADR-012). Cada migración exige copia previa real y el «sí» de un fundador (32.4). La aceptación de la spec exige además el contraste externo de la 28.15 (32.2).

#### Decisión 36: cierre de la 009 y sustitución del contraste externo

El 12 de diciembre de 2026, tras el GO definitivo de GPT sobre el PR #181 (HEAD `f6cd326`) y su merge (`82deebe`), Alejandro pidió cerrar la spec 009, literalmente: «cierra la 09 la t036 la valemos con un experimento tuyo con datos de prueba q generes lo mas reales posibles».

| # | Tema | Decisión |
| --- | --- | --- |
| 36.1 | Contraste externo de la 28.15 para la 009 (T036; 32.2; 35.10) | **Enmienda la 35 y la 32.2 solo para la 009.** El extracto real se sustituye por un contraste del gestor contra un banco de referencia independiente, con cuatro créditos ficticios de mercado colombiano y tres convenciones bancarias.<br>- Con la convención de ADR-022 coincide al peso: ≤ $1 por cuota, incluidos los abonos.<br>- Las otras dos convenciones (tasa redondeada del extracto, interés truncado) tienen su causa declarada y las corrige el ancla del saldo del extracto (35.4).<br>El detalle está en `specs/009-creditos-deudas/evidence.md` §4. La tolerancia de ≤ $5 por cuota no cambia |
| 36.2 | Aceptación de la 009 | **Aceptada con salvedades.** Las salvedades:<br>- la 36.1;<br>- T037, pendiente sin darse por superada;<br>- al registrar el primer crédito real, comparar el saldo de Juntia con el primer extracto y anclarlo si supera el aviso de la 35.10 (iii) |
| 36.3 | Lo que no cambia | Ni la condición de uso con datos reales de la 32.1 y la 34.28, ni la decisión de los fundadores de terminar los siete bloques de planificación antes de usar Juntia en el día a día (veredicto de GPT del 12 de diciembre de 2026, adoptado). La mejora SQL de `update_credit` sigue en el backlog |

#### Decisión 37: Cuentas, activos y patrimonio, Clarify de la spec 010

Los fundadores respondieron el 12 de diciembre de 2026 las quince preguntas de Clarify de la spec 010 · Cuentas, activos y patrimonio (C-1 a C-15; `specs/010-cuentas-activos-patrimonio/clarify-preguntas.md`, PR #182). Alejandro respondió en nombre de los dos, literalmente: «y sobre las decisiones vamos con las recomendadas tuyas». Las quince quedan en la opción (a), la recomendada; el gestor transmitió su texto.

| # | Tema | Elección |
| --- | --- | --- |
| 37.1 | Saldo de una cuenta (C-1) | **Declarado con fecha**, como una foto. Ningún movimiento lo mueve y ninguna foto crea un gasto o un ingreso |
| 37.2 | Qué se registra (C-2) | Cuentas y productos, bienes y deudas, con listas cerradas. Solo en pesos y por valor total, sin unidades ni rentabilidad |
| 37.3 | Otras deudas (C-3) | Una «otra deuda» declarada, con saldo y fecha, sin tabla. Avisa si ya está registrada como crédito |
| 37.4 | Lo de Nosotros (C-4) | Cada elemento es de Yo **o** de Nosotros desde que se crea, sin conversión. Tiene una participación informativa, 50/50 por defecto, como la 35.3 |
| 37.5 | Vista de Yo (C-5) | «Tu parte de lo de Nosotros» va en un bloque aparte y **no se suma**. No hay indicadores combinados en v1 |
| 37.6 | Metas (C-6) | No se suman al patrimonio ni se vinculan a cuentas en v1 (DEC-G01, DEC-G03). El vínculo pasa a Flujo y liquidez |
| 37.7 | Bien y crédito (C-7) | Vínculo informativo, de un bien por crédito y en el mismo contexto. No cambia ninguna suma ni ADR-022 |
| 37.8 | Valor de un bien (C-8) | El valor estimado actual, con fecha. Un inmueble sobre planos cuenta por lo pagado hasta hoy |
| 37.9 | Transferencias entre cuentas (C-9) | No existen como movimiento en v1 |
| 37.10 | Capital de la cuota (C-10) | **Ninguna métrica cambia**: confirma la 35.1. El patrimonio refleja el capital como menos deuda |
| 37.11 | Ingreso compartido y arriendos (C-11) | El ingreso sigue privado (§7.3). ADR-j y los arriendos pasan a Flujo y liquidez |
| 37.12 | Liquidez (C-12) | Un dato descriptivo de disponibilidad por cuenta. **Nunca** una cifra de «disponible» (DEC-R17) |
| 37.13 | Desactualización (C-13) | 30 días para cuentas a la vista, efectivo y otras deudas; 90 días para CDT, fondos, pensiones y bolsa; 12 meses para bienes. Calibrable (28.16) |
| 37.14 | Evolución (C-14) | En v1, la foto de hoy y el historial de cada elemento. La gráfica, más adelante |
| 37.15 | Navegación (C-15) | «Patrimonio» en `/plan/patrimonio`, con «Cuentas», «Bienes» y «Deudas». Inicio y §15.3 no cambian |

**ADR-023 · Cuentas, bienes y patrimonio**: **Aceptado** el 12 de diciembre de 2026, con el GO definitivo de GPT sobre el PR #182 (HEAD `6f033bc`), en el mismo PR y antes de su merge (ADR-012). **Lo que esta decisión no autoriza:** ni implementar ni migrar nada de la 010 antes del merge de su PR documental y de la aceptación de ADR-023. Cada migración exige copia previa real y el «sí» de un fundador (32.4).

#### Decisión 38: aceptación de la 008 (Distribución mensual)

El 12 de diciembre de 2026, con la evidencia de la 008 escrita en el PR de cierre (#184, 008-T073), Alejandro respondió en nombre de los fundadores, literalmente: «Aceptada con salvedades». El gestor transmitió su texto.

| # | Tema | Decisión |
| --- | --- | --- |
| 38.1 | Aceptación de la 008 (008-T074) | **Aceptada con salvedades.** Las salvedades quedan abiertas y no se dan por superadas:<br>- SC-001 y SC-007 (T071) y VoiceOver en iPhone con Safari (T072);<br>- SC-008 parcial: axe y el ancho pasan, pero no hay una cifra registrada de CLS = 0 en la carga de `/plan/distribucion` (T065);<br>- la alerta p95 de la 34.27.5 sin conectar a la distribución (`[V]` 8, parte de rendimiento);<br>- el INP al guardar en alerta (T062);<br>- F-1, es decir T017 a T020 y la parte de F-1 de T022, en el nivel C (34.27.1).<br>La evidencia está en `specs/008-presupuesto-integral/evidence.md` |
| 38.2 | El GO de GPT de #175 y #176 (008-T043 y T070) | **No está transcrito en el repositorio.** No se reconstruye su texto. La evidencia indirecta es la siguiente:<br>- los fundadores fusionaron los dos PR;<br>- el `gate-completo` está en verde sobre el último HEAD de cada uno (`1fd7cda` y `efd4f13`);<br>- la ronda de GPT sobre #176 dejó el hallazgo F176-01, corregido en `efd4f13` antes del merge |
| 38.3 | Lo que no cambia | La condición de uso con datos reales de la 34.28: la 008 aceptada y en producción **más** todas las filas de «Antes del uso con datos reales» (`specs/005-gate-mvp-1/evidence.md`) y 005-T092. Esta aceptación no cierra ninguna de ellas. **Además**, por la **36.3**, los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día: ni T094 ni el nivel B empiezan antes. La guardia del borrado sigue activa hasta 007-T050 |

#### Decisión 39: comps de la spec 010 (Patrimonio)

El 12 de diciembre de 2026, con los comps 10·1 a 10·3 en el PR #185 (`specs/010-cuentas-activos-patrimonio/comps/` y `design-comps.md`), Alejandro respondió en nombre de los fundadores, literalmente: «Sí, con las (a)». El gestor transmitió su texto. Quedan **aprobados** los comps 10·1 (resumen del patrimonio), 10·2 (revisar saldos) y 10·3 (un bien con su crédito), a 390 y 1440 px, en claro y oscuro, con sus capturas y hashes sin cambios, y las diez preguntas P-1 a P-10 en la opción (a), la recomendada (P-*n* es la 39.*n*).

| # | Tema | Elección |
| --- | --- | --- |
| 39.1 | Rótulo del total de cuentas y bienes (P-1; FR-087) | **«Lo que tienes» en Yo y «Lo que tienen» en Nosotros**, con «Cuentas y bienes» debajo. «Activos» y «Pasivos» siguen siendo internos |
| 39.2 | Cifra grande (P-2) | El patrimonio neto, con la resta debajo |
| 39.3 | Disponibilidad (P-3) | Un dato en la línea de cada cuenta, sin subgrupos ni subtotales |
| 39.4 | Tu parte de lo de Nosotros, en Yo (P-4) | Un bloque al final, con borde punteado y su propia resta; nunca se suma a lo propio (37.5) |
| 39.5 | Parte de cada uno, en Nosotros (P-5) | Una tarjeta informativa con el neto de la parte de cada uno |
| 39.6 | Nota de las metas en Nosotros (P-6) | «Las metas de ustedes son apartados dentro de este dinero; no se suman». En Yo sigue el texto fijo de FR-060 |
| 39.7 | «Sin cambio» en Revisar saldos (P-7) | Un botón conmutador al lado del campo, que se desactiva al escribir un importe |
| 39.8 | Fecha del lote (P-8) | Hoy para todas; para otra fecha, la hoja de una foto de cada elemento |
| 39.9 | Bien con el crédito pagado (P-9) | «Sin deuda vigente vinculada», sin resta |
| 39.10 | Parte de cada uno de «valor menos lo que se debe» (P-10) | No se muestra; la participación reparte solo el valor |

**Lo que esta decisión no autoriza.** No verifica las `[V]` de los comps (texto al 200 %, contraste AA, teclado, lector de pantalla y CLS), que siguen abiertas para el PR B. No cambia ADR-023 ni el alcance de la 010.

#### Decisión 40: Flujo y liquidez, Clarify de la spec 011

Los fundadores respondieron el 12 de diciembre de 2026 las quince preguntas de Clarify de la spec 011 · Flujo y liquidez (C-1 a C-15; `specs/011-flujo-liquidez/clarify-preguntas.md`, PR #188). Alejandro respondió en nombre de los dos, literalmente: «Sí, todas (a)». Las quince quedan en la opción (a), la recomendada (C-*n* es la 40.*n*); el gestor transmitió su texto.

| # | Tema | Elección |
| --- | --- | --- |
| 40.1 | Flujo de cada contexto (C-1) | **Yo y Nosotros por separado**: en Yo, los ingresos, los gastos privados y los abonos a créditos de Yo; en Nosotros, los gastos compartidos por su importe completo y los abonos a créditos de Nosotros, sin ingresos. Las liquidaciones no son entradas ni salidas. Ninguna métrica nueva; `net_cash_outflow` sigue sin implementarse |
| 40.2 | Lo de Nosotros en Yo (C-2) | «Tu parte de lo de Nosotros» en un bloque aparte, **sin sumarla** (como 35.3 y 37.5): la parte real guardada, la prevista por el reparto de cada versión y los aportes propios a metas compartidas |
| 40.3 | Qué es lo previsto (C-3) | Las instancias de Recurrentes sin resolver (los ingresos condicionales y desconocidos, aparte y sin sumar), las cuotas de la tabla de un crédito sin recurrencia vinculada que vencen después de hoy y, aparte, los aportes programados |
| 40.4 | Previsto y real (C-4) | **Lado a lado, nunca combinados**: ni «cierre estimado» ni diferencias por instancia (29.4) |
| 40.5 | Diferencia entre lo que entra y lo que sale (C-5) | **Solo en lo real**, descrita en palabras; nunca en lo previsto |
| 40.6 | Créditos en el flujo (C-6) | Una sola fuente por cuota: la recurrencia vinculada o, si no hay, la tabla, rotulada. Un abono real es una salida aparte que no es gasto; los abonos planeados siguen en «otro» (35.7) |
| 40.7 | Horizonte (C-7) | Los meses pasados (solo lo real), el en curso y los 12 siguientes (solo lo previsto), mes por mes, **sin saldo acumulado** |
| 40.8 | Dónde está el dinero (C-8) | Las cuentas de la 010 agrupadas por disponibilidad, con la suma de cada grupo rotulada «saldos declarados» y su fecha más antigua. **Sin total general ni cifra de «disponible»** (DEC-R17) |
| 40.9 | Metas y cuentas (C-9) | Vínculo informativo de una meta con una cuenta del mismo contexto: «apartado para metas», con un aviso neutro si pasa del saldo. Nunca un «libre» (cierra lo que dejó abierto la 37.6) |
| 40.10 | Fondo de emergencia (C-10) | Cobertura **teórica**: el saldo de las metas de emergencia dividido entre un gasto esencial mensual **declarado**, en meses con un decimal truncado y con sus supuestos a la vista (cierra la 34.6, P-10) |
| 40.11 | Ingreso compartido y arriendos (C-11) | El ingreso sigue privado (§7.3; 28.9). Un arriendo de algo de los dos lo registra quien lo recibe. ADR-j no se escribe en v1 |
| 40.12 | Inmuebles de inversión (C-12) | Su flujo y su rentabilidad no entran en v1: pasan a Proyecciones y escenarios |
| 40.13 | Datos viejos (C-13) | Los saldos desactualizados siguen sumando, con su fecha y el recuento por grupo. El gasto esencial declarado se desactualiza a los 90 días |
| 40.14 | Navegación (C-14) | «Flujo» en `/plan/flujo`, con «Entra y sale» y «Dónde está el dinero». Inicio y §15.3 no cambian |
| 40.15 | Compromisos con fin (C-15) | Una línea por compromiso (por ejemplo, la cuota inicial a la constructora) con lo que falta hasta la última cuota, en forma b2 y con la fecha de la última. **Sin total** entre compromisos y sin restarlo de nada. No es una deuda (37.8; 010 FR-036) |

**ADR-024 · Flujo y liquidez**: **Aceptado** el 12 de diciembre de 2026, con el GO definitivo de GPT sobre el PR #188 (HEAD `a88cc72`), en el mismo PR y antes de su merge (ADR-012). **Lo que esta decisión no autoriza:** ni implementar ni migrar nada de la 011 antes del merge de su PR documental, de la aceptación de ADR-024 y de la de la 010 (28.18, condición 6). Cada migración exige copia previa real y el «sí» de un fundador (32.4).

#### Decisión 41: aceptación de la 010 (Cuentas, activos y patrimonio)

El 12 de diciembre de 2026, tras el GO definitivo de GPT sobre el PR #187 (HEAD `54b5303`), su merge (`802f8ef`) y el despliegue en Vercel, Alejandro respondió en nombre de los fundadores, literalmente: «Aceptada con salvedades». El gestor transmitió su texto.

| # | Tema | Decisión |
| --- | --- | --- |
| 41.1 | Aceptación de la 010 | **Aceptada con salvedades.** Las salvedades, sin darse por superadas:<br>- T035: SC-006, SC-007, SC-008 y VoiceOver en iPhone con Safari sobre US1 a US3 (V6), que hacen los dos fundadores;<br>- la revalidación de K con datos reales (32.3), en la fila de `specs/005-gate-mvp-1/evidence.md`;<br>- con el primer dato real, la copia previa a cada migración de producción es obligatoria (32.4). |
| 41.2 | Producción | El backend entró con T018 (copia previa no hecha por la 32.4, con la autorización literal «Solo pruebas; sí, aplica»; `closure.sql` en solo lectura con las cuatro tablas `net_worth_*` en 0) y la interfaz con el #187. El detalle está en `specs/010-cuentas-activos-patrimonio/evidence.md` §1 y §2 |
| 41.3 | Lo que no cambia | La 36.3: los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día; no se inician T094 ni el nivel B. Siguen en el backlog T037 de la 009, la mejora SQL de `update_credit` y T050 de la 007. Lo siguiente es Flujo y liquidez (011) y, después, Proyecciones y escenarios |

#### Decisión 42: comps de la spec 011 (Flujo y liquidez)

El 12 de diciembre de 2026, con los comps 11·1 a 11·3 en el PR #190 (`specs/011-flujo-liquidez/comps/` y `design-comps.md`), Alejandro respondió en nombre de los fundadores, literalmente: «Sí, con las (a)». El gestor transmitió su texto. Quedan **aprobados** los comps 11·1 (Entra y sale), 11·2 (Dónde está el dinero) y 11·3 (Cobertura teórica del fondo de emergencia), a 390 y 1440 px, en claro y oscuro, con sus capturas y hashes sin cambios, y las diez preguntas P-1 a P-10 en la opción (a), la recomendada (P-*n* es la 42.*n*).

| # | Tema | Decisión |
| --- | --- | --- |
| 42.1 | Pasar entre las dos secciones de Flujo (P-1) | Un selector de dos opciones bajo el título, como el de Yo y Nosotros |
| 42.2 | La diferencia de lo real (P-2; 40.5) | Una frase dentro de «Ya pasó», con su alcance («En lo tuyo (sin tu parte de Nosotros): …») y en tinta normal, también cuando salió más de lo que entró |
| 42.3 | Abonos y lo apartado para metas (P-3) | En «Ya pasó», bajo la línea «Fuera de entró y salió», cada uno en su fila |
| 42.4 | Instancias por confirmar a 390 (P-4) | Los totales visibles y la lista con «Ver las N instancias»; a 1440, la lista abierta |
| 42.5 | Compromisos con fin (P-5; 40.15) | Un bloque propio bajo «Por confirmar», solo al mirar el mes en curso; una línea por compromiso, sin total |
| 42.6 | Cuotas de meses pasados sin resolver (P-6) | Aparte, sin importe, con «cuota n de N», la fecha y un enlace a Recurrentes |
| 42.7 | Posible doble registro (P-7) | Un aviso neutro dentro de la línea «Cuotas según la tabla del crédito», con el nombre de la recurrencia y «Revisar en Créditos» |
| 42.8 | Grupos sin cuentas (P-8; 40.8) | Los cuatro grupos siempre, en el mismo orden; el vacío dice «Ninguna cuenta», sin cifra |
| 42.9 | Lo apartado que pasa del saldo (P-9; 40.9) | Una línea neutra con ícono de información en la fila de la cuenta, sin la marca ámbar ni cifra de faltante |
| 42.10 | La cifra de la cobertura (P-10; 40.10) | Grande, con la marca «Teórica» y los dos supuestos siempre visibles |

**Lo que esta decisión no autoriza.** No verifica las `[V]` de los comps, que siguen abiertas para el PR B: el texto al 200 %, el contraste AA de la marca ámbar y de la tinta secundaria, el teclado y el lector de pantalla (y el CLS). No cambia ADR-024 ni el alcance de la 011, y no autoriza el PR B antes de que el PR A esté en producción (Plan, pasos 6 y 7).

#### Decisión 43: Proyecciones y escenarios, Clarify de la spec 012

Los fundadores respondieron el 13 de diciembre de 2026 las dieciséis preguntas de Clarify de la spec 012 · Proyecciones y escenarios (C-1 a C-16; `specs/012-proyecciones-escenarios/clarify-preguntas.md`, PR #192). Alejandro respondió en nombre de los dos, literalmente: «si a todas nos vamos con lo recoemndado [recomendado]». Las dieciséis quedan en la opción (a), la recomendada (C-*n* es la 43.*n*); el gestor transmitió su texto.

| # | Tema | Decisión |
| --- | --- | --- |
| 43.1 | Qué entra en la base (C-1) | **Solo lo registrado, tal como está**: las instancias de Recurrentes sin resolver, las cuotas de los créditos y los aportes programados. Los ingresos condicionales y desconocidos quedan «fuera de la base» y un escenario puede incluirlos. **Nada se extrapola del historial** (22.9) |
| 43.2 | Gastos que no están en Recurrentes (C-2) | Un supuesto **«otros gastos del mes»** que la persona escribe, fijo o como rango. Sin él, un aviso visible lo dice. Juntia no lo deriva del historial |
| 43.3 | Punto de partida del saldo (C-3) | La suma de las cuentas del grupo **«a la vista»** (el de Flujo, 40.8), con la fecha más antigua y el recuento de desactualizadas; la persona puede añadir otros grupos como supuesto. Las demás cuentas siguen en el patrimonio proyectado |
| 43.4 | Rangos a lo largo de los meses (C-4) | Una **banda bajo–alto**, extremo por extremo; **nunca el punto medio** (ADR-017 §2) |
| 43.5 | Horizonte (C-5) | **Hasta 60 meses**, mes a mes, con atajos de 3, 6, 12, 36 y 60; 12 por defecto. Lo que cae después se resume (saldo pendiente al final, fecha estimada de terminación) |
| 43.6 | «Tu parte» en Yo (C-6) | Se resta, **en una línea propia y rotulada**, con el supuesto visible «pagas tu parte desde tus cuentas», que se puede quitar. Su parte del patrimonio y de las deudas de Nosotros, aparte y sin sumar (35.3, 37.5, 40.2) |
| 43.7 | Qué proyecta Nosotros (C-7) | Deudas, patrimonio y compromisos de Nosotros, mes a mes, **sin saldo proyectado**, con «sin ingresos compartidos registrados» (28.9; 40.11) |
| 43.8 | Ajustes de un escenario (C-8) | **Una lista cerrada de diez**: cambiar o quitar un ingreso; un ingreso nuevo; incluir un ingreso condicional; un gasto único o en cuotas; un gasto mensual nuevo o cambiado; un abono extra a un crédito; un crédito supuesto; un aporte a una meta; un bien o su valor supuesto; invertir. Sin ajustes libres por mes |
| 43.9 | Rendimiento y valorización (C-9) | **Solo con una tasa que la persona escribe**, rotulada como suya; sin tasa, 0 %. Juntia no propone ninguna tasa. Es de una inversión supuesta o de un bien, nunca de una meta (DEC-G05 no cambia). «Abonar o invertir» se muestra en columnas, **sin ganador** (DEC-R17) |
| 43.10 | Inmueble sobre planos (C-10) | Una **marca**, solo de Proyecciones, para que las cuotas de una recurrencia (la cuota inicial a la constructora) suban el valor del bien proyectado; no cambia la recurrencia ni el bien real (37.8). Sin marca, el valor se queda quieto y un aviso lo dice |
| 43.11 | Inmuebles de inversión (C-11; 40.12) | Con los ajustes de siempre: el arriendo como ingreso nuevo de quien lo recibe, los gastos como gastos mensuales y la vacancia como meses sin arriendo. **Sin cifra de rentabilidad** en v1 |
| 43.12 | Varias metas a la vez (C-12) | **Cada meta por su lado**, con los importes que escribe la persona y el mes en que llegaría, en copy condicional. Juntia no reparte ni prioriza. Lo apartado no se resta del saldo y, si pasa del saldo proyectado, un aviso neutro lo dice |
| 43.13 | Guardar escenarios (C-13) | **Solo sus supuestos** (nombre, horizonte y ajustes), nunca resultados; se recalculan al abrirlos. Hasta 10 por contexto. Los de Yo, de su dueño; los de Nosotros, de los dos, con conflicto de edición avisado. Se pueden borrar (cierra lo que la 35.6 dejó a esta spec) |
| 43.14 | Comparar (C-14) | La base y **hasta dos escenarios del mismo contexto**, en la misma gráfica y en una tabla, con la diferencia frente a la base en palabras. Nunca Yo contra Nosotros, ni un orden por resultado ni un «mejor» |
| 43.15 | Avisos (C-15) | **Descriptivos y solo dentro de la proyección**, en copy condicional: el primer mes en que el saldo bajaría de $0 (por borde), el mes en que una meta llegaría, el saldo pendiente de cada crédito al final, meses con varios gastos únicos y lo apartado que pasa del saldo. Nunca en Inicio ni por notificación |
| 43.16 | Navegación (C-16) | «Proyecciones» en `/plan/proyecciones`, con «Base» y «Escenarios». Inicio y §15.3 no cambian. Desde el simulador de Créditos, «Llevar a un escenario» |

*Constancia (13 dic 2026, revisión adversarial del gestor sobre el PR #192):* la lista de la 43.8 pasa a once ajustes. El undécimo, `base_override` («otros gastos» y «tu parte», solo en Yo y desde una fecha), no es una decisión nueva: cumple lo que la 43.2 y la opción (a) de C-2 prometían («pueden cambiarla en un escenario»).

**ADR-025 · Proyecciones y escenarios** quedó **Aceptado** el 13 de diciembre de 2026 con el GO definitivo de GPT sobre el PR #192, en el mismo PR y antes de su merge (ADR-012). **Lo que esta decisión no autoriza:** ni implementar ni migrar nada de la 012 antes del merge de su PR documental, de la aceptación de ADR-025 y de la de la 011 (28.18, condición 6). No autoriza ninguna cifra proyectada fuera de la ruta de Proyecciones, ni cambia la 22.9, ADR-017 §3 ni ADR-024 §3 fuera de ella. No encarga los comps 12·1 a 12·3, que se piden aparte. Cada migración exige copia previa real y el «sí» de un fundador (32.4).

#### Decisión 44: aceptación de la 011 (Flujo y liquidez)

El 13 de diciembre de 2026, tras el GO definitivo de GPT sobre el PR #193 (HEAD `7a5bdeb`), su merge (`8b730d2`) y el despliegue en Vercel, Alejandro eligió en nombre de los fundadores, ante la pregunta del gestor, la opción «Aceptada con salvedades». La decisión 43 (Clarify de la 012) se registra en el PR #192.

| # | Tema | Decisión |
| --- | --- | --- |
| 44.1 | Aceptación de la 011 | **Aceptada con salvedades.** T034 quedó aprobada el mismo día, literal: «034 aprobado por nosotros». Las salvedades, sin darse por superadas:<br>- axe a 1440, en barrido manual;<br>- la medición con el volumen D-8;<br>- la revalidación con datos reales (32.3), en la fila de P2 de `specs/005-gate-mvp-1/evidence.md`;<br>- con el primer dato real, la copia previa a cada migración de producción es obligatoria (32.4). |
| 44.2 | Producción | El backend entró con T018 (copia previa no hecha por la 32.4, con la autorización literal «Solo pruebas; sí, aplica»; `closure.sql` en solo lectura con las dos tablas de Flujo en 0) y la interfaz con el #193. El detalle está en `specs/011-flujo-liquidez/evidence.md` |
| 44.3 | Lo que no cambia | La 36.3: los fundadores completan los siete bloques de planificación antes de usar Juntia en el día a día; no se inician T094 ni el nivel B. Siguen en el backlog T037 de la 009, T035 de la 010, la mejora SQL de `update_credit`, T050 de la 007 y el caso de `keepsUnknown` en Patrimonio. Lo siguiente es Proyecciones y escenarios (012), el último bloque |

#### Decisión 45: consumo de infraestructura y bloqueo de `juntia-dev` (enmienda la 18)

El 13 de diciembre de 2026, tras el aviso de Supabase por egress, Alejandro pidió, literalmente: «Traslada las pruebas automatizadas de base de datos, integración y E2E que requieren Supabase al entorno efímero de GitHub Actions. Prohíbe técnicamente las pruebas automatizadas contra juntia-dev por defecto. […] No introduzcas Docker en mi equipo, nuevos proveedores ni servicios pagos. Mantén todos los gates obligatorios y los controles de seguridad».

| # | Tema | Decisión |
| --- | --- | --- |
| 45.1 | Dónde corren las pruebas con Supabase | Solo en GitHub Actions. `juntia-dev` queda bloqueado por defecto para pruebas, siembras y mediciones (`loadEnvTest` y `.claude/settings.json`); solo un fundador habilita un comando, en una terminal interactiva |
| 45.2 | Consumo | La política y los umbrales de `docs/TESTING.md`, «Consumo de infraestructura». Los umbrales los propuso el gestor; el merge de este PR los adopta |
| 45.3 | Planes y arnés | Los planes de `auto_explain` hacia el cliente se rechazan también con el opt-in, y el arnés de `tests/perf/` queda **suspendido** hasta disponer de un entorno efímero compatible (F195-01 y F195-02) |
| 45.4 | Lo que no cambia | Los gates, los controles de seguridad y lo que se prueba |

#### Decisión 46: comps 12·1 a 12·3 de Proyecciones y escenarios

El 14 de diciembre de 2026, ante las preguntas P-1 a P-9 de `specs/012-proyecciones-escenarios/design-comps.md` (PR #196), los fundadores respondieron, literalmente: «sobre las comps aceptamos todas tus recomendaciones». Son de presentación: no cambian cifras, alcance, spec ni ADR-025.

| # | Tema | Decisión |
| --- | --- | --- |
| 46.1 | La proyección (P-1 a P-4) | Una sola gráfica con saldo, deudas y patrimonio; los supuestos después de la gráfica, abiertos; en 36 y 60 meses, año a año con «Ver los 60 meses»; el horizonte con botones de 3, 6, 12, 36 y 60 y «Otro mes» |
| 46.2 | El editor (P-5 a P-7) | Los ajustes y el resultado en la misma pantalla; el tipo de ajuste en una lista agrupada; ante un conflicto en Nosotros, se muestra lo guardado y queda a la vista el cambio sin guardar |
| 46.3 | La comparación (P-8 y P-9) | Una cifra a la vez en la gráfica (saldo, deudas o patrimonio) y la diferencia con la base en una frase, además de la tabla |
| 46.4 | Comps | Aprobados los de 12·1 a 12·3 como están dibujados (paso 3 del Plan). El patrimonio, cuando es un rango, va como banda y no como una línea: su punto medio no se muestra (ADR-025 §5). Los comportamientos sin mesa que `design-comps.md` lista siguen exigidos por la spec en el PR B. No se da por verificada ninguna `[V]` |

#### Decisión 47: destino de la restauración real de una copia de producción

El 15 de diciembre de 2026, ante los destinos propuestos en el PR #199 (quickstart de la 002 §4.4), los fundadores respondieron, literalmente: «A: PostgreSQL local». Es el destino de la restauración real de V14 (`specs/005-gate-mvp-1/tasks.md`, T097), que con la copia de T079 es condición previa al primer dato real (32.4 y 36.3).

| # | Tema | Decisión |
| --- | --- | --- |
| 47.1 | Destino elegido (A) | Un clúster PostgreSQL 17 **desechable** en el equipo de un fundador, creado para la prueba, que solo escucha en `localhost` y se borra al terminar. Se restaura con `scripts/restore-plain.sh` hasta `RESTAURACIÓN LISTA`. La receta está en el quickstart de la 002 §4.4 |
| 47.2 | Descartado: el CI (D) | El job `restore-drill` alimentado con la copia real: el repositorio es público, y los logs y los artefactos de CI también. Ningún dato real pasa por CI |
| 47.3 | Lo que no cambia | La 32.4, la 36.3 y T079/T097 siguen pendientes; esta decisión solo fija dónde se restaura. WSL (B) y un proyecto Supabase temporal (C) quedan como alternativas descartadas en §4.4 |

*Constancia (15 de diciembre de 2026):* T079 y T097 se hicieron ese día en el destino A, con el GO de GPT sobre el #199 y la autorización de los fundadores («sí autorizo»). La salida está en `specs/005-gate-mvp-1/evidence.md`, «Antes del uso con datos reales», y la receta, corregida con la intercalación de producción, en el quickstart de la 002 §4.4.

#### Decisión 48: verificaciones humanas sustituidas por una verificación con agentes, y cierre de la 012

El 15 de diciembre de 2026, los fundadores pidieron, literalmente:

> «la parte q nos toca porfavor recreala con agentes y mira q todo funciona bien, la manera de probar nosotros sera cuando empecemos con datos rales y el feedback q tengamos telo damos para hacer correcciones si aplica»

Sobre los defectos que esa verificación dejó abiertos, respondieron, literalmente:

> «Corrige con tu criterio»

El gestor transmitió los dos textos. La verificación y sus correcciones están en el PR #200. GPT dio primero un NO GO acotado a F200-01 y F200-02 (dos explicaciones financieras de M4 y M6) y después el **GO definitivo sobre `c0ca80c`** (run 49590848988), con F200-01 y F200-02 cerrados y sin hallazgos nuevos. Los fundadores lo fusionaron en `86ff758`; despliegue de Vercel verificado.

**Aceptación de GPT sobre el #200**, que fija cómo se registra la sustitución, literal:

> «Registrar como sustituidas por decisión de los fundadores, no como verificaciones humanas ejecutadas. Mantener VoiceOver real y tiempos humanos como salvedades para el uso cotidiano»

En la misma revisión, GPT aceptó la evidencia operativa de T097 y pidió consolidarla en este PR, con la receta corregida para ICU `en-US` (decisión 47, constancia). **Esta decisión las registra.** Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 48.1 | Qué se sustituye | Las verificaciones humanas de las aceptaciones con salvedades que seguían pendientes:<br>- **007-T119:** SC-005, con la enmienda 32.5;<br>- **008-T071:** SC-001 y SC-007;<br>- **008-T072:** VoiceOver sobre US1, US3 y US7;<br>- **009-T037:** SC-007, SC-008 y VoiceOver;<br>- **010-T035:** SC-006, SC-007, SC-008 y VoiceOver;<br>- **012-T035:** SC-006, SC-007 y VoiceOver.<br>Cada una queda «sustituida (decisión 48)», **por decisión de los fundadores y no como una verificación humana ejecutada** (aceptación de GPT sobre el #200), con las salvedades de la 48.3. **Ninguna se da por verificada por personas** |
| 48.2 | Método | Lo hicieron agentes, el 15 de diciembre de 2026:<br>- **el entorno:** un arnés local que monta los componentes reales del producto con datos ficticios, sin base de datos. No se usó `juntia-dev` (decisión 45) ni se escribió en producción. Las escrituras se simularon en el navegador: prueban la pantalla y el mensaje, no el servidor, que cubren las pruebas de integración, E2E y axe con sesión de CI de cada PR. El arnés no se sube al repositorio;<br>- **la comprensión:** 22 agentes «usuario nuevo», sin ver código ni especificación, a 390 y 1440 px, en claro y oscuro; sus respuestas se compararon con claves sintéticas. Fueron dos agentes por SC, lo que no equivale a una muestra de personas;<br>- **el sustituto de VoiceOver:** el árbol de accesibilidad, un recorrido solo con teclado, axe (WCAG 2.0, 2.1 y 2.2, A y AA) a 390 y 1440 en los dos temas, el recuento de objetivos menores de 44 px y cinco agentes «lector de pantalla» que recorrieron US1 a US3 de cada spec con el árbol y el teclado.<br>**Resultado:** todas las tareas de la 48.1 pasan con observaciones; 010 SC-007 pasa sin ellas. El detalle por SC está en el PR #200 y, con una línea, en el `evidence.md` de cada spec |
| 48.3 | Lo que **no** se verificó | Queda como **salvedad**, para el feedback del uso real (primer literal) y el uso cotidiano (aceptación de GPT), sin darse por superado:<br>- **VoiceOver real en iPhone con Safari:** el rotor, el orden de lectura, la pronunciación de las cifras en es-CO y el anuncio de las regiones vivas. Sigue con V6 en el nivel B, y V5 sigue en el nivel C;<br>- **los tiempos de los SC con límite**, porque el reloj de los agentes incluye la compilación y las esperas de la herramienta: 008 SC-001 (3 min), 009 SC-007 (3 min), 010 SC-006 (4 min) y SC-007 (2 min), y 012 SC-006 (3 min);<br>- la escritura real contra el servidor de producción, y las fechas en es-CO en Safari iOS |
| 48.4 | Defectos corregidos (PR #200) | Con el criterio del gestor (segundo literal):<br>- **D1 a D9**, entre ellos D7 (ALTO, accesibilidad): el foco caía en `<body>` al cerrar cualquier hoja o diálogo abierto sin disparador;<br>- **M1 a M9:** lo que es cada fila del calendario de la 007; «Pagado con meta» y el ejecutado negativo de la 008, explicados; la nota de la cuota y «Día de pago (opcional)» de la 009; «absorbe el redondeo» solo cuando lo es (009); el mes de la cifra de las metas, la tasa supuesta junto a «abonar o invertir» y la comparación año a año a 390 (012); «Sin asignar» anunciado (008); y el foco al primer error (009);<br>- el foco al encabezado del destino después de guardar y navegar, en la distribución y en el alta de crédito.<br>**Ninguna cifra cambia** (M4 y M5 solo describen). Cambian dos textos aprobados: la nota D-4 de la 009 y «De la pareja este mes · {n} gastos» de la 007, registrados en el #200 |
| 48.5 | Pendientes declarados | Sin hacer y sin darse por superados:<br>- los nombres de las metas en «Pagado con meta» (M2), que piden cambios en el servidor y en SQL;<br>- la palabra «gasto» visible en el calendario de la 007;<br>- el foco después de guardar y navegar fuera de la distribución y del alta de crédito (M10), sin confirmar fuera del arnés;<br>- los objetivos menores de 44 px (B8), que son una decisión del sistema de diseño, y los campos de fecha nativos (B12), para revisar en el uso real;<br>- los bajos no hechos: «Lo que tienen» de la 010 (necesita gate de diseño), el título «Confirmar» de la 007 (viene de la 006), «Suele pagar …» en el panel de escritorio de la 007, la vista previa en vivo de la hoja de ajuste de la 012, «Completa este dato.» repetido en `Input` y el foco al desplegar las cuotas de la 009;<br>- el job `a11y-session`, en 572 s de 660 en el gate del #200: no bloquea, pero el margen se achica. **El presupuesto no se sube automáticamente** (`docs/TESTING.md`, tabla de presupuestos) |
| 48.6 | Aceptación de la 012 | **Aceptada con salvedades** el 15 de diciembre de 2026, con T035 sustituida (48.1). No hubo una frase propia de los fundadores para la 012: su aceptación es la que pidieron en el primer literal, que deja la prueba de ellos para el uso real. Las salvedades están en `specs/012-proyecciones-escenarios/evidence.md` |
| 48.7 | Cuándo rige | Con el merge del #200 y de este PR documental, cada uno con el GO definitivo de GPT. El #200 tiene el GO definitivo de GPT sobre `c0ca80c` (run 49590848988; F200-01 y F200-02 cerrados, sin hallazgos nuevos) y lo fusionaron los fundadores en `86ff758`, con el despliegue de Vercel verificado. Falta el merge de este PR documental |
| 48.8 | Lo que no cambia | Las revalidaciones con datos reales (32.3 y 32.5), las filas de «Antes del uso con datos reales», T092, T094 y el nivel B (32.1, 34.28 y 36.3); el nivel C (31.4), con V5. No autoriza ningún dato real ni rebaja ningún criterio de las specs: solo cambia quién y cómo hace estas tareas. No es un precedente para otras verificaciones humanas |

#### Decisión 49: plan de habilitación del uso real

El 15 de diciembre de 2026, ante el plan consolidado que preparó el gestor para habilitar el uso con datos reales (con su recomendación y las precisiones de GPT, que dio GO a su planteamiento técnico), los fundadores respondieron, literal:

> «Sí, aprobamos»

El plan reparte lo pendiente en tres grupos: **A**, lo estrictamente necesario antes del primer dato real o de abrir T094 (las filas de «Antes del uso con datos reales» de `specs/005-gate-mvp-1/evidence.md` y T092); **B**, las comprobaciones del periodo de uso real y su observación longitudinal (nivel B); y **C**, lo opcional que no impide usar Juntia. El plan no está en el repositorio: esta decisión registra lo que aprobaron. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 49.1 | Qué se aprueba | El plan, con las propuestas P1 a P10, la cadencia A1 y la corrección C1 tal como quedaron con las precisiones de GPT (tabla de abajo). P1, P2, P3, P5 y P8 cambian quién o cómo se hace una verificación: rigen **por esta aprobación expresa**, no por la decisión 48, que no es un precedente (48.8). P4, P6, P7, P9 y P10 no sustituyen ninguna verificación |
| 49.2 | Orden | 1) C1, el #202; 2) V14 sobre el esquema definitivo; 3) el PR documental de las decisiones 49 y 50 y de ADR-026; 4) el PR de la PWA (decisión 50); 5) su despliegue; 6) V12; 7) V16; 8) V3 básica, con la parte A de V10, «Mi cuenta → Privacidad» (FR-067), V11 y T050, en una sesión por fundador. Después, un PR documental con las filas del grupo A, el #177 actualizado y la guía de configuración inicial; T092; y T094. A1 y P9 se hacen después de V14 y antes de T092. *Constancia:* el orden aprobado no tenía la PWA; la decisión 50 la pone entre V14 y V12 |
| 49.3 | C1 hecho | **C1 está en producción.** El #202 tuvo el GO definitivo de GPT sobre `1c732ad8` (run 49602154012) y se fusionó en `96544c78`. La migración `20261215120000_update_credit_clear_signals.sql` se aplicó en producción **antes** del merge (R15): la aplicó el gestor el 15 de diciembre de 2026, después del preflight de solo lectura y el dry-run, con el «sí» de Alejandro, literal: «Sí, aplícala». Producción queda con **33 migraciones verificadas**, y los privilegios de la firma de 18 argumentos de `update_credit` se verificaron en solo lectura. Etiqueta: `db-prod-2026-12-15-update-credit`. Copia previa: «no hay copia, lo esperado» (32.4; producción todavía no tiene datos reales). **El egress del ciclo está pendiente de confirmar por los fundadores** en el panel de Supabase |
| 49.4 | V14 del esquema definitivo | **Pendiente.** La copia y la restauración del 15 de diciembre de 2026 (T079 y T097, decisión 47) se hicieron sobre el esquema de 32 migraciones: no se les atribuye la migración de C1, que no contenían. Una copia y una restauración nuevas, con `MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`, acreditan el esquema definitivo. Las hace el fundador con gpg, con el gestor |
| 49.5 | Lo que no cambia | Ningún dato real entra antes de cerrar las filas del grupo A. Cerradas esas verificaciones previas y con la autorización de los fundadores, **T092 puede ser la primera sesión con datos reales** (P4). **T094 solo se abre después de cumplir T092** (32.1, 34.28 y 36.3). Cada paso de escritura en producción, en Vercel o en `juntia-dev` necesita el «sí» de un fundador; `juntia-dev` sigue bloqueado (decisión 45) y los agentes no lanzan CI. Antes de cualquier operación en la nube se comprueba el consumo vigente y se registran los límites. Ninguna verificación trasladada se da por superada (31.5), ningún umbral cambia, y los agentes no ven cifras reales, credenciales, extractos, copias ni exportaciones |

**Las propuestas, tal como quedaron:**

| # | Qué | Queda así |
| --- | --- | --- |
| P1 | V16 por equivalencia | Variante (b): el arnés local de la decisión 48, sin Supabase ni `juntia-dev`, sobre el SHA que se vaya a usar con datos reales. La equivalencia con el #177 se acredita por archivo, **incluidas las dependencias compartidas** (primitivos). Se repiten las siete celdas si es sencillo con el arnés; si no, solo las afectadas, con justificación. Se pierde que la siembra pase por el servidor real |
| P2 | V12 | El gestor hace el rollback y la promoción con la herramienta de Vercel, con la autorización expresa de la dueña de la cuenta antes de **cada** operación. Se usan dos despliegues existentes compatibles con el mismo esquema; nunca `2a99a3e`. Con la PWA, rige además ADR-026 (sin despliegues artificiales) |
| P3 | V3 y las metas | Opción (i): lo que depende de metas, del teclado nativo y del giro pasa al primer día de uso real, con V4 y V6 (nivel B). V3 conserva una comprobación básica de acceso y de persistencia entre dispositivos. No se crea ninguna meta ficticia |
| P4 | T092 | Se integra en la primera sesión útil de configuración financiera real, con la guía de configuración inicial. **No se fabrican movimientos** para cumplir criterios: si algo aún no ocurrió, se registra como pendiente y se pide la decisión |
| P5 | FR-013 durante los 7 días | Muestreo declarado en las ventanas de uso, sin afirmar cobertura completa. No se contrata infraestructura ni se exportan registros sensibles. Cualquier fuga sigue siendo crítica |
| P6 | La red en V3 | Aceptada: el gestor da una lista cerrada de dominios esperados y el fundador responde «solo esos: sí/no». No se comparte un HAR |
| P7 | V11 | Aceptada, sin cambio: humana, al final de la sesión de V3, un fundador por vez, espaciados por el límite de correos de Auth |
| P8 | T050 | Se reutiliza la evidencia existente (la exportación de V3 y el `closure.sql` en solo lectura de la 011 y la 012), pero se comprueban **todos** los criterios originales antes de levantar la guardia. Un fundador da el «sí» para levantarla |
| P9 | Los movimientos de prueba de producción | Se anulan los 3 activos desde la interfaz, con autorización, conservando la auditoría y verificando que no contaminen los totales |
| P10 | Recordatorio de la copia | Recordatorio semanal en el calendario, sin automatización |
| A1 | Cadencia de copias (FR-062) | Los domingos, a cargo del fundador con gpg. Cada copia se guarda en dos ubicaciones seguras, y los dos fundadores acceden a la frase de cifrado por el gestor de contraseñas. Rige desde el primer dato real (32.4) |
| C1 | `update_credit` | Un PR pequeño y aislado, antes de V12, V16 y V3, seguido de una V14 nueva (49.4). **Hecho** (49.3) |

Además: T050 y la medición D-8 no bloquean, y D-8 no se ejecuta ahora. No se añaden otras mejoras de UX ni funcionalidades; la única excepción es la PWA básica de la decisión 50. **Enmendado por la decisión 51** (15 de diciembre de 2026): antes de T092 se corrigen además los hallazgos que bloquean de la auditoría de UX. *Constancia:* sin la enmienda, esta frase no admitía ninguna otra mejora de UX antes del uso real. La guía de configuración inicial la prepara el gestor para el caso de uso original (cuentas y saldos, ingresos, recurrentes, apartamentos, créditos, metas, distribución mensual y proyecciones), respetando Yo y Nosotros.

#### Decisión 50: PWA básica instalable antes del uso con datos reales

El 15 de diciembre de 2026, ante la propuesta técnica del gestor (instalar Juntia como app de pantalla de inicio, con un service worker mínimo y sin modo offline) y las respuestas de GPT a sus siete preguntas, los fundadores respondieron, literal:

> «Sí, ratificamos»

La arquitectura y sus requisitos obligatorios están en **ADR-026** (`docs/adr/ADR-026-pwa-instalable-minima.md`), aceptado con esta decisión. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 50.1 | Qué se hace | Juntia se puede instalar en iPhone y Android como app de pantalla de inicio: manifest, iconos de la marca, modo standalone y colores de tema. El splash es **lino** y el icono, **bosque**. **Levanta el aplazamiento** registrado en `docs/design/DESIGN_SYSTEM.md` §3a («Sin manifest ni service worker») |
| 50.2 | Service worker mínimo | Sí, con service worker mínimo (GPT, respuesta 1). Cuando una navegación falla por falta de red, muestra una página estática «Sin conexión», con el texto: «Juntia necesita internet para mostrar y guardar tus datos. Vuelve a conectarte para continuar». Nada más se guarda en el teléfono |
| 50.3 | **No es un modo offline** | Sin red no se lee ni se guarda nada, y la página lo dice. CLAUDE.md (punto 10), §7.5, ADR-006 y la «PWA más completa» de MVP-3 no cambian |
| 50.4 | Recuperar la contraseña en iOS instalado | **Antes** de pedir el correo, la app avisa que la recuperación se inicia y se completa en Safari, y que después se entra en la app con la contraseña nueva. La redacción final va en el PR de la PWA, con ese contenido |
| 50.5 | Android | Compatible, sin laboratorio de dispositivos: se valida en los teléfonos reales de los fundadores. No cierra «Android real» del nivel C (31.4) |
| 50.6 | Incluido además | La sincronización de `theme-color` con el tema elegido en Mi cuenta y `formatDetection`, **sin tocar `themeScript`** |
| 50.7 | Especificación | Sin spec de Spec Kit: bastan ADR-026, esta decisión y los criterios de aceptación del ADR |
| 50.8 | Fuera de alcance | El offline completo, cualquier cola de sincronización, las notificaciones push, la PWA avanzada de MVP-3 y el SMTP propio (sigue aplazado) |
| 50.9 | Cuándo rige y orden | Rige con el merge del PR documental que la registra, con el GO de GPT. La implementación va en **un PR de código aparte**, después de V14 del esquema definitivo y antes de V12, V16 y V3 (49.2), con un único gate completo sobre el candidato final |
| 50.10 | Lo que no cambia | P3 de la decisión 49: no se recuperan las verificaciones trasladadas al primer día ni se añaden gastos ficticios. Sin migraciones, dependencias nuevas, Docker, `juntia-dev` ni servicios externos. No reabre la aceptación técnica de MVP-1 (nivel A) ni ninguna aceptación de las specs |

#### Decisión 51: auditoría de UX y corrección de lo que bloquea antes de T092 (enmienda la 49)

El 15 de diciembre de 2026, la prueba de V3 en el primer iPhone encontró defectos de UX que no habían visto las revisiones previas, en
escritorio y con agentes: el área segura inferior, el teclado en «Anotar gasto» y el icono (`specs/005-gate-mvp-1/evidence.md`, fila de V3
en los teléfonos). Los fundadores pidieron una auditoría general de UX del uso diario y, ante la propuesta del gestor de corregir antes de
T092 solo lo que bloquea, respondieron, literal:

> «si hazla así, solo lo que bloquea antes de T092»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 51.1 | La auditoría | Una auditoría general de UX del uso diario, a 390 y 1440 px, con Impeccable, las heurísticas de Nielsen, las guías de Apple y el movimiento grabado cuadro a cuadro. Se hace ya. **Su informe no va al repositorio**; los hallazgos que se corrijan se citan en sus PR |
| 51.2 | Qué se corrige antes de T092 | **Solo lo que bloquea** (precisado por la 51.6, que suma tres MOLESTA) («BLOQUEA»): lo que impide el uso diario o puede llevar a registrar mal un dato. T092 tiene una precondición nueva: **corregidos y en producción los hallazgos BLOQUEA de la auditoría de UX** (005-T092) |
| 51.3 | Qué se corrige después | Lo que molesta y el pulido se corrigen con la app en uso, sin bloquear T092 ni T094 |
| 51.4 | Qué enmienda | La frase de la 49 que no admitía otras mejoras de UX ni funcionalidades antes del uso real, salvo la PWA de la decisión 50. *Constancia:* esa frase decía, literal: «No se añaden otras mejoras de UX ni funcionalidades; la única excepción es la PWA básica de la decisión 50» |
| 51.5 | Lo que no cambia | Las filas de «Antes del uso con datos reales», P3 (sin metas ni gastos ficticios), P4, la 49.5 y el orden de T092 y T094. No añade funcionalidades. Las correcciones siguen las reglas de siempre: PR revisado, gate y GO de GPT. Las decisiones de marca, como el icono, siguen siendo de los fundadores y no se resuelven como un hallazgo BLOQUEA |
| 51.6 | Precisión del 16 de diciembre de 2026: tres MOLESTA antes de T092 | La pasada visual de la auditoría dio **0 BLOQUEA, 3 MOLESTA y 12 PULIDO**. De esos 15 hallazgos, 9 son desviaciones del código respecto a la especificación. Los fundadores respondieron, literal: «ya», cuando el gestor preguntó si esos tres MOLESTA se corregían ya o en la primera semana de uso. Los tres se corrigen **antes de T092**, en un PR de código propio, aparte del #207 (el #208), y entran en la precondición de T092 (005-T092):<br>- **VI1:** contenedores anidados en Inicio › Metas sin metas;<br>- **VI2:** columnas partidas y texto superpuesto en Actividad · Nosotros a 1440;<br>- **VI3:** estados vacíos resueltos de cuatro maneras.<br>El resto de los MOLESTA y todo el PULIDO siguen con la app en uso (51.3).<br>**Ampliación del mismo día** (literal de los fundadores: «Inclúyelos también»): entran también estos estados vacíos, en el #208:<br>- Flujo, que sustituye el comp 11·1i;<br>- Planes, con `bookmark-simple`;<br>- el panel «Elige un movimiento», que se oculta cuando el mes está vacío.<br>*Constancia:* hasta esta precisión, antes de T092 solo se corregían los hallazgos BLOQUEA (51.2), y la 51.6 no incluía estos estados vacíos |
| 51.7 | La tarjeta del plan en Inicio (D-10c, F137-3), después de T092 | El #207 diagnosticó un defecto de `planIfReady`: un usuario real puede perder **de forma sistemática** la tarjeta del plan en Inicio. Si la lectura de Planes tarda más que el resto de Inicio, la tarjeta nunca aparece. El plan sigue visible en Actividad › Planes. El defecto es anterior al #207: la misma prueba falló en el run 49303927013, sobre `fe2443d3`. Ante la recomendación del gestor, los fundadores respondieron el 16 de diciembre de 2026, literal: «sí, de acuerdo con tus recomendaciones». **Se queda como está y se corrige después de T092**, en un PR aparte. La opción preferida es que la tarjeta llegue por streaming, en un hueco con su alto reservado. **No bloquea T092** y entra en lo que se corrige con la app en uso (51.3; `docs/BACKLOG_MVP2.md`). Mientras tanto, si la prueba de accesibilidad vuelve a fallar por esto en un gate, se relanza ese job; lo pide un fundador, porque los agentes no lanzan CI. *Constancia:* hasta esta fila, lo que se corregía con la app en uso eran solo los hallazgos MOLESTA y PULIDO de la auditoría (51.3) |
| 51.8 | Dos reglas propuestas por GPT, aprobadas el 16 de diciembre de 2026 | GPT revisó el #205 y propuso dos reglas. Los fundadores las aprobaron, literal: «Sí, apruebo ambas».<br>**1. Pagos a la constructora de un inmueble sobre planos.** Es una regla documental, sin desarrollo nuevo:<br>- la participación en el inmueble representa la propiedad;<br>- el reparto del gasto representa la responsabilidad económica de ese pago concreto;<br>- las dos pueden coincidir, pero no tienen que hacerlo de forma automática;<br>- cada pago se registra con su pagador y su reparto reales, y el valor acumulado pagado del inmueble se actualiza a mano («Actualizar lo pagado»), así que no se duplican cifras.<br>La entrega del inmueble y el inicio de la hipoteca siguen **pendientes y no bloquean**: esa transición no se registra mientras no se acuerde cómo evitar el doble conteo, y se retoma cuando se acerque la entrega real (`specs/005-gate-mvp-1/guia-configuracion-inicial.md`, paso 5).<br>**2. Secuencia de V10 parte A**, que quita la dependencia circular de exigir una exportación con datos reales antes del primer dato real:<br>(1) completar las demás precondiciones del grupo A; (2) autorizar T092; (3) ejecutar P9 antes del primer registro real; (4) registrar los primeros movimientos reales; (5) comprobar el JSON, el CSV y la privacidad con las dos cuentas; (6) cerrar V10 parte A antes de autorizar T094.<br>**V10 parte A deja de ser precondición de T092 y pasa a serlo de T094.**<br>*Constancia:* la parte A de V10 iba con V3 (T081), antes del primer dato real (decisión 31, precisión del 2 de diciembre de 2026), y era una de las filas de «Antes del uso con datos reales» que T092 exigía cerradas |

**Límite de GPT** (revisión documental preliminar del #205, 16 de diciembre de 2026, transmitida por el gestor; no es un literal): antes del uso real no se agregan funciones nuevas ni se amplía la auditoría de UX. Después del #206, el #207 y el #208, solo se corrigen defectos críticos o impedimentos comprobados. T092 y T094 siguen pendientes de la autorización de los fundadores. 007-T050 sigue sin bloquear, la medición D-8 no se ejecuta, y P9 se completa antes del primer registro real.

#### Decisión 52: anatomía de las hojas con formulario

El 16 de diciembre de 2026, ante tres propuestas del gestor sobre la auditoría de UX de las hojas (el botón principal dentro del contenido desplazable, la falta de × en las hojas sin `bare` y Escape sin confirmación), Alejandro respondió, literal:

> «voy con lo q me recomiendas»

Cambia la anatomía del primitivo `BottomSheet` de la 001. El detalle está en `docs/design/COMPONENT_SPECIFICATIONS.md` §BottomSheet. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 52.1 | Pie fijo (C, opción 1) | La acción principal de toda hoja con formulario va en un pie fijo, como Guardar en Anotar, con el relleno del área segura y, encima, el resumen o el aviso. Queda sobre el teclado y, si Safari la reporta en `visualViewport`, sobre su barra inferior [V]. Las excepciones (Vincular recurrente, el editor de distribución) y el pie que vuelve al flujo con el texto ampliado (16 rem) son detalle de implementación de esta fila, descritos en la especificación; no son decisiones aparte |
| 52.2 | La × (opción (a)) | La × va en el encabezado de las hojas sin `bare`, como en los marcos `bare`; se quita el «Cerrar» del final |
| 52.3 | Descartar | Todas las hojas con formulario confirman antes de descartar cambios, con Escape, la ×, el scrim o el gesto, con el texto de Anotar, también en sus variantes de escritorio (`Modal`). Sin texto nuevo |
| 52.4 | Lo que no cambia | Los textos, las protecciones de las escrituras en curso o de resultado desconocido y el comportamiento de Anotar |

Queda pendiente de gate, porque el literal no lo resuelve: que «Cancelar», donde existe dentro del formulario, cierre sin preguntar. La corrección K de la misma auditoría («Reintentar» a 44 px) es de accesibilidad y no forma parte de esta decisión.

#### Decisión 53: Metas en una fila compacta en el Inicio vacío

El 17 de diciembre de 2026, en V3 en su iPhone sobre `e8d7a56f`, Alejandro sintió fuera de lugar los dos estados vacíos seguidos
del Inicio sin datos: el de gastos, centrado, y debajo el de Metas, alineado a la izquierda. Así los había aprobado la pasada
visual del 16 de diciembre (VI1, 51.6). El gestor preguntó: «En Inicio, sin gastos ni metas, aparecen dos estados vacíos
seguidos: el de gastos, centrado, y debajo el de Metas, alineado a la izquierda. Así lo aprobaron el 16 de diciembre en la
pasada visual (VI1), pero ahora ustedes lo sienten fuera de lugar. ¿Cómo lo dejamos?». Las opciones eran «Fila compacta
(Recomendado)», «Centrar Metas» y «Dejarlo como está». Alejandro respondió, literal:

> «Fila compacta (Recomendado)»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal. Se implementó en el #214 (merge
`b192acd5`) y está en `docs/design/COMPONENT_SPECIFICATIONS.md` §GoalStack.

| # | Tema | Decisión |
| --- | --- | --- |
| 53.1 | La fila compacta | En el Inicio vacío, Metas va en una sola fila compacta: el título, el ícono de 20 px, la frase y «Crear una meta» como enlace de al menos 44 px. El único estado vacío grande es el de gastos |
| 53.2 | Cuándo aplica | En Nosotros, sin gastos compartidos (04·6). En Yo, sin movimientos del mes. Que en Yo aplique con aportes y sin metas es una extensión del gestor, por coherencia, no parte del literal |
| 53.3 | Lo que no cambia | En todos los demás casos sigue VI1 (51.6). *Constancia:* hasta esta decisión, VI1 regía también en el Inicio vacío |


#### Decisión 54: pantallas de arranque de iOS antes de T092

El 20 de diciembre de 2026, Alejandro reportó que al abrir la PWA instalada en frío la pantalla se veía negra unos 3 s. El
gestor le propuso dejarlo para después de T092, con la pregunta «¿Lo dejo planeado para después de T092?», y Alejandro respondió, literal:

> «y porq no de una vez?»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal. Se implementó en el #215 (merge
`ac642ee3`), con la enmienda 2 de ADR-026 (§10).

| # | Tema | Decisión |
| --- | --- | --- |
| 54.1 | Cuándo | Las pantallas de arranque se hacen ya, antes de T092, no después |
| 54.2 | Qué | 12 pantallas de arranque de iOS, en lino con el isotipo, de 375×667 a 440×956, solo en vertical y solo para iPhone (`src/lib/brand/splash.ts`). La meta `apple-mobile-web-app-capable` va por `metadata.other`, porque Next 16.4.6 ya no la emite |
| 54.3 | Límite conocido | En horizontal y en iPad, el arranque sigue en negro |

#### Decisión 55: precarga de navegación en el service worker

Con las pantallas de arranque (decisión 54), detrás quedaban de 1 a 3 s de espera del servidor. El gestor preguntó: «Las
pantallas de arranque ya quitan la pantalla negra. Detrás quedan ~1-3 s de espera del servidor… ¿Agregamos algo más en este
mismo PR para acortar esa espera?». Las opciones eran «Precarga en el SW (Recomendado)», «Solo las pantallas» y «Precarga y
mantener caliente». Alejandro respondió, literal:

> «Precarga en el SW (Recomendado)»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal. Se implementó en el #215 (merge
`ac642ee3`), con la enmienda 2 de ADR-026 (§10), que cambia R3 y R5.

| # | Tema | Decisión |
| --- | --- | --- |
| 55.1 | Qué | `navigationPreload` en el service worker: toda navegación GET del mismo origen se responde con la precarga o, si no hay, con la red (R5) |
| 55.2 | Rutas excluidas (R3) | También pasan la precarga, para que siga habiendo una sola petición y no se canje dos veces un código PKCE o un token de invitación. Siguen sin página offline y sin Cache Storage |
| 55.3 | Reversión | `navigationPreload.disable()` |
| 55.4 | Lo que no se hace | Mantener la función caliente (opción c) y un `loading.tsx` de nivel superior (opción b) quedan descartados o para después. El servidor no tiene un arreglo seguro del arranque con sesión que no toque la autenticación (JWKS de producción, consultado en solo lectura: 1 clave EC ES256) |

#### Decisión 56: categoría de gasto «Domicilios», antes de T092

El 21 de diciembre de 2026, el gestor preguntó: «¿Agrego la categoría «Domicilios» con esa regla antes de T092?». La regla es la
de la fila 56.2. Alejandro respondió, literal:

> «sí, agrega Domicilios antes de T092»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 56.1 | Qué y cuándo | Se agrega la categoría de gasto «Domicilios», antes de T092. Amplía la lista de categorías de §6.1.1. **Hecho en el #216** (merge `dca630a2`, 22 de diciembre de 2026, 04:30 UTC), con la migración `20261221120000_category_delivery.sql` aplicada antes en producción (§15.1). Va después de Restaurantes |
| 56.2 | La regla | La comida lista pedida por app va en Domicilios. El mercado pedido por Rappi va en Mercado. Salir a comer sigue en Restaurantes |
| 56.3 | Motivo | Quieren ver cada mes cuánto gastan en domicilios frente a cocinar, y todavía no hay datos reales que reclasificar |
| 56.4 | Ícono y color | El ícono `moped` de Phosphor, con `AppIcon`, en lavanda. Tinte en claro `#E6DFF0` / `#5B4683`; en oscuro `#29233A` / `#C5B6E8`. Alejandro lo aprobó el 21 de diciembre de 2026, después de ver las capturas del #216. Pregunta del gestor: «¿Aprueban la moto en lavanda para Domicilios?». Respuesta literal: «sí, apruebo la moto en lavanda». *Constancia:* decía «Sin decidir: el ícono y el color: los fundadores los verán en el PR» |

#### Decisión 57: los saltos del teclado se corrigen antes de T092

El 22 de diciembre de 2026, en V3 sobre `dca630a2`, los fundadores reportaron, literal: «lo q vemos raro sigue siendo cuando se
abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan». El gestor recomendaba dejar el arreglo para después
de T092 y preguntó: «¿Dejamos el arreglo del teclado para después de T092?». Alejandro respondió, literal:

> «Arréglalo antes»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 57.1 | Cuándo | Los saltos al abrir el teclado se corrigen antes de T092, no después. La recomendación del gestor era la contraria. **Hecho en el #217** (merge `f35cbff2`, 23 de diciembre de 2026, 02:39 UTC), sin migración (§15.1) |
| 57.2 | La curva | La hoja sube y baja con el teclado en 200 ms, la opción B de la hoja de prueba. Literal de Alejandro, sobre `d40ed23e`: «Mejor la B»; y, a si el botón ya llega a tiempo: «llega a tiempo» |
| 57.3 | La prueba en el iPhone | Alejandro, 22 de diciembre de 2026, en Safari de un iPhone 17 Pro Max, con la hoja de prueba.<br>Sobre `adc649d5`: «lo probe funciona muchi mejor pero el boton creo q llega tarde con la animacion pero el salto no lo percibo es mas q el boton de cerrar la hoja llega tarde»; «pasa siempre, también las siguientes veces 17 pro mac»; «pero tambien pasa q cuando se cierra el teclado el boton tarda en llegar abajo creo q es por la animacion, deberia sincronizarse con la de la entrada de la hoha y la cerrada del teclado».<br>Sobre `37fc5ea5`, la versión fusionada: «todo bien» |
| 57.4 | Sin confirmar | La causa exacta del atraso del botón no se separó, y falta la versión de iOS. En la app real, en la app instalada y en el otro teléfono no se ha probado: es parte de V3. *Constancia:* la fila 57.2 decía «Sin confirmar: en qué hojas y en qué teléfono pasa: no lo dijeron, y el gestor pidió un video. La causa tampoco está confirmada en un teléfono» |

#### Decisión 58: la copia y la restauración no se repiten antes de T092

El 22 de diciembre de 2026, con producción en 34 migraciones y la copia del 15 de diciembre hecha con 33, el gestor preguntó:
«¿Aceptan no repetir la copia y la restauración antes de T092?». Alejandro respondió, literal:

> «Aceptamos no repetirla»

El gestor transmitió el texto. Si una fila y el texto literal difieren, manda el texto literal.

| # | Tema | Decisión |
| --- | --- | --- |
| 58.1 | Qué se acepta | La copia y la restauración del 15 de diciembre de 2026, con 33 migraciones, bastan para entrar a T092 con 34. **Esa copia no contiene la migración 34**, y no se le atribuye |
| 58.2 | Alcance | Es una excepción al criterio de la 49.4, solo para `20261221120000_category_delivery.sql`. No es una regla para migraciones futuras: si se agrega otra antes de T092, esta aceptación no la cubre |
| 58.3 | Motivos que dio el gestor | La migración solo agrega una categoría y reordena; el `restore-drill` del gate del #216 pasó con ella; y todavía no hay datos reales |
| 58.4 | Propuesta del gestor, **no decidida** | Hacer una copia nueva apenas terminen T092, ya con datos reales. Se les dijo, y no respondieron a esa parte |

#### Dataset dorado: quién lo produce y cuándo

El caso de octubre de `docs/design/COMPONENT_SPECIFICATIONS.md` y la tabla de DEC-G04 de `docs/design/HANDOFF_CLAUDE_CODE.md` son el **dataset dorado** de la suite (ADR-011). Retirarlo de las pantallas de la 001 no lo hace opcional. Vive en **un único módulo tipado del dominio**, que crece por slice:

| Parte del dataset | La produce | Con qué pruebas |
| --- | --- | --- |
| Tipos del dataset —contexto Yo/Nosotros, persona, moneda COP— y los movimientos **privados** de Sara, que suman exactamente 412.900 | Especificación de **P0-1** | Dinero, categorías y consumo privado |
| Los seis gastos compartidos de octubre con sus repartos (55/45 y 50/50), el saldo Sara +429.900 / Tomás −429.900 y la liquidación parcial de 200.000 | Especificación de **P0-2** | Repartos, `computeBalance`, liquidaciones, el «gasto existe una vez» |
| Aportes de Sara 500.000 y Tomás 400.000, meta Japón y las siete filas de DEC-G04 | Especificación de **P0-3** | Ledger de metas, no doble conteo, `total_destinado_neto` |

Reglas:

1. **Los valores se copian de los documentos de diseño, nunca se recalculan.** Si un cálculo no los reproduce, el cálculo está mal.
2. Donde el diseño solo da un total —los 412.900 privados de Sara—, la especificación que lo usa define las filas, que deben sumar **exactamente** ese total y se marcan como completadas por el slice.
3. **La 001 no produce ninguna parte:** no tiene dominio financiero. Al cierre de F0-b —la 001 y P0-1 aceptadas— existe el módulo con sus tipos y la parte de P0-1. Las partes de P0-2 y P0-3 son el resto de aquel entregable de F0-b, transferido explícitamente a esos slices.
4. Como en el arranque progresivo de ADR-011: un slice de la tabla **no mergea** sin añadir su parte y las pruebas que la consumen.

#### Comportamiento provisional en la 001

La 001 no tiene servidor, cuentas ni datos. Aplicar las decisiones 4, 6, 8, 9 y 10 sin inventar comportamiento exige una regla: **lo que todavía no existe dice que no existe**. Nunca se presenta como si una consulta real hubiera devuelto vacío o cero. Es la misma regla que impide presentar datos simulados como reales (§10.3).

- **Aviso de versión base en el shell.** Mientras no haya persistencia, el AppShell muestra un aviso visible de que esta versión todavía no guarda datos. Desaparece cuando P0-1 conecta el servidor. Con él, los estados vacíos de la decisión 9 se leen como diseño y no como resultado de una consulta.
- **Ninguna afirmación financiera sin datos.** Ninguna pantalla muestra «$0», «Al día», «le debe», totales, barras de presupuesto ni progreso de metas. Un estado vacío neutral («Todavía no hay movimientos») está permitido; una cifra, no.
- **Anotar** sigue visible y operable, también con el atajo `N`, porque es la acción protagonista del shell. Al activarlo abre un aviso explícito de que registrar gastos llega con P0-1, **sin campos que aparenten guardar**.
- **Balance** (escritorio, decisión 4): su ruta existe y muestra un estado de «todavía no disponible» que explica que el balance aparece cuando exista la pareja (P0-2). Nunca «Al día» ni una cifra.
- **Mi cuenta** (decisión 8): el acceso mínimo lleva a `/cuenta`, que dice que la cuenta llega con el inicio de sesión (P0-1).
- **Tema** (decisión 6): en la 001 sigue al sistema (`prefers-color-scheme`), con el script bloqueante y los dos temas completos. No hay selector manual hasta que exista Mi cuenta › Apariencia, prevista con P0-1. El tema oscuro de la 001 se verifica emulando el esquema de color del sistema.
- **Selector Yo/Nosotros** (decisión 10): cambia y recuerda el contexto; el contenido no varía porque no hay datos.

La especificación 001 diseña el aspecto y el copy de cada uno de estos estados con el paquete de diseño. Lo que no puede hacer es sustituirlos por datos de ejemplo.

**Acceso a datos: decidido.** El mecanismo de acceso a datos, que figuraba aquí como pendiente, lo resuelve ADR-013, aceptado el 4 de noviembre de 2026 (decisión 15). No afecta a la 001, que no tiene base de datos.
