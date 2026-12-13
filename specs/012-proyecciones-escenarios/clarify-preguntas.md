# Proyecciones y escenarios (012) · preguntas de Clarify para los fundadores

> **Respondidas el 13 dic 2026: todas (a).** Literal de Alejandro, en nombre de los fundadores: «si a todas nos vamos con lo recoemndado [recomendado]». Registro en [spec.md](spec.md), «Session 2026-12-13 · Clarify», y en el maestro, decisión 43 (C-*n* es la 43.*n*). Este archivo queda como registro de lo que se preguntó y de las demás opciones.

13 de diciembre de 2026. Son las marcas `[NEEDS CLARIFICATION]` de [spec.md](spec.md), una por pregunta, con el mismo número (C-1 a C-16). Solo entra lo que no resuelven la decisión 28 (28.9, 28.11, 28.12), la 22.9, la 29.4, la 32, la 34.27, la 34.28, la 35, la 37 ni la 40. Todas son **propuestas `[P]`**: ninguna está decidida hasta que ustedes respondan (maestro §15.9). La primera opción de cada una, la **(a)**, es la recomendada. **Todas las cifras son ficticias**: salen de los casos de Ana y Beto de las specs 009 a 011 y de [contracts/casos-sinteticos.md](contracts/casos-sinteticos.md); ninguna sale de `docs/propuestas/`.

**Qué es esta pantalla, en una frase.** Proyecciones toma lo que ya tienen en Juntia (sus recurrentes, sus créditos, sus cuentas, sus metas) y lo «corre hacia adelante» mes a mes, para ver cómo quedarían el saldo de sus cuentas, sus deudas y su patrimonio. Un **escenario** es un «¿y si…?» encima de eso: un viaje, un abono, un ingreso que se pierde. Nada de eso toca sus datos reales.

**Ya decidido, no se pregunta:**

- son **simulaciones con supuestos a la vista**, nunca predicciones (28.12): todo dice «con estos supuestos…»;
- **Juntia no aconseja**: nunca «te alcanza», «conviene», «mejor opción» ni «deberías» (DEC-R17);
- privado por defecto: un escenario de Yo solo lo ve su dueño; uno de Nosotros solo usa lo compartido; no hay «total del hogar» (28.11);
- el ingreso es privado y Nosotros no tiene ingresos registrados (28.9; 40.11);
- ninguna cifra existente cambia: ni el gasto, ni el Balance, ni los presupuestos, ni Flujo, ni el patrimonio (35.1, 37.10, 40.1);
- el simulador de un solo crédito ya existe en Créditos y no se guarda; Proyecciones lo usa como motor (35.6);
- el inmueble sobre planos cuenta lo pagado y lo que falta pagarle a la constructora no es deuda (37.8);
- el Análisis sigue sin extrapolar (22.9);
- método 34.27.6: un PR documental, uno o dos de implementación, Claude Design solo para patrones nuevos, ninguna spec E2E nueva (6 de 6).

**Cómo responder.** Como en la 009, la 010 y la 011, basta con una línea: «Sí, todas (a)», o las que cambien («todas (a) salvo C-5 (b)»). Las respuestas se registran en la spec («Clarifications») y, con su literal, en el maestro.

---

## Bloque 1 · Con qué se arma la proyección

**C-1 · ¿Qué entra en la «base», lo que Juntia proyecta si no cambian nada?** (FR-010)

*Ejemplo.* Ana tiene en Recurrentes su salario de $6.200.000, internet de $120.000, servicios entre $180.000 y $240.000, y un bono de $2.000.000 «si se cumple la meta del trimestre». Tiene un crédito de libre inversión con cuota de $277.777 y un aporte programado de $300.000 al fondo de emergencia.

- **(a) Recomendada. Solo lo que ya está registrado, tal como está.** Entran el salario, internet, los servicios (como rango), la cuota del crédito y el aporte programado, mes a mes. **El bono condicional no entra** en la base: aparece como «fuera de la base», y un escenario puede incluirlo si ustedes quieren. Nada se calcula del historial.
  *En su planificación:* la base muestra lo que ustedes ya se comprometieron a mirar; si algo falta, es porque no está en Recurrentes, y se ve.
- (b) Lo mismo, y además el bono y cualquier ingreso condicional.
  *En su planificación:* la base se ve más optimista; si el bono no llega, la proyección estaba inflada desde el principio.
- (c) Lo mismo que (a), y además el promedio de lo que gastaron en los últimos tres meses.
  *En su planificación:* la base parece más completa, pero es una extrapolación: Juntia decidiría que el pasado se repite, que es justo lo que la 22.9 evita, y le corresponde a Estadísticas y sugerencias.

**C-2 · ¿Cómo entran los gastos que no están en Recurrentes (mercado, salidas, varios)?** (FR-012)

*Ejemplo.* Ana gasta cada mes en mercado, transporte y salidas, pero nada de eso es recurrente. Sin contarlo, su saldo proyectado subiría entre $3.023.043 y $3.908.044 al mes (E1), y una parte no le queda; con unos otros gastos de $900.000 a $1.300.000, subiría entre $2.123.043 y $2.608.044. *(Cifras corregidas en la revisión del gestor del 13 de diciembre de 2026 para que coincidan con E1; la opción elegida no cambia.)*

- **(a) Recomendada. Un supuesto «otros gastos del mes» que ustedes escriben**, como importe fijo o como rango (por ejemplo, de $900.000 a $1.300.000), desde el mes siguiente. Si no lo escriben, la proyección lo dice con un aviso visible: «no incluye los gastos que no están en Recurrentes».
  *En su planificación:* la cifra es suya y la ven; pueden cambiarla en un escenario («¿y si gastamos $300.000 menos?»).
- (b) Juntia lo calcula con el promedio de los últimos meses.
  *En su planificación:* no tienen que escribir nada, pero Juntia estaría extrapolando (lo mismo que C-1 (c)), y un mes atípico (diciembre) movería todo el año.
- (c) No se incluyen; solo el aviso.
  *En su planificación:* la proyección queda siempre demasiado optimista.

**C-3 · ¿Desde qué dinero arranca el saldo proyectado?** (FR-020)

*Ejemplo.* Ana tiene en Patrimonio: ahorros $3.250.000 (actualizado hace 2 días), billetera $180.000 (hace 45 días), un fondo a la vista $2.400.000, un CDT de $8.000.000 que vence en enero y una pensión voluntaria de $15.300.000.

- **(a) Recomendada. La suma de sus cuentas «a la vista»** (el mismo grupo de Flujo): $5.830.000, con la fecha más antigua y «1 desactualizado» a la vista. El saldo declarado se toma como el de hoy. Si quieren, añaden otros grupos (por ejemplo, el CDT) como supuesto. Las demás cuentas siguen contando en el patrimonio proyectado, sin cambios.
  *En su planificación:* el saldo proyectado responde «¿cómo quedarían mis cuentas de uso diario?», y una cuenta vieja no se esconde.
- (b) Todas las cuentas, incluidos el CDT y la pensión: $30.280.000.
  *En su planificación:* el saldo se ve mucho más alto, y mezcla dinero que no se puede usar pronto; se lee como «tengo $30 millones para gastar».
- (c) Desde cero: solo el cambio acumulado («sube $2.100.000 al mes»), sin saldo.
  *En su planificación:* no depende de que actualicen saldos, pero no responde «¿bajaría de cero en algún mes?».

**C-4 · Los gastos e ingresos estimados (con rango), ¿cómo se ven a lo largo de los meses?** (FR-021)

*Ejemplo.* Los servicios de Ana van de $180.000 a $240.000; sus «otros gastos», de $900.000 a $1.300.000. Mes a mes, la diferencia se acumula: en abril de 2027, su saldo proyectado va de $16.142.171 a $18.567.176.

- **(a) Recomendada. Una banda con dos bordes**: el bajo (ingresos en su mínimo y gastos en su máximo) y el alto (al revés). Nunca el punto medio.
  *En su planificación:* ven el caso prudente y el optimista a la vez; la incertidumbre no desaparece por redondear.
- (b) Solo el borde bajo, el prudente.
  *En su planificación:* una sola línea, más simple, pero siempre la peor cara de lo que estimaron.

**C-5 · ¿Hasta cuándo se proyecta?** (FR-023)

*Ejemplo.* El inmueble sobre planos se entrega en julio de 2027; el crédito de vivienda termina en 2038; la boda es en 2030.

- **(a) Recomendada. Hasta 60 meses (5 años)**, mes a mes, con atajos de 3, 6, 12, 36 y 60 meses. Lo que cae después (el final del crédito, cuotas pendientes) se resume: «saldo pendiente al final», «fecha estimada de terminación: noviembre de 2038».
  *En su planificación:* llegan a la entrega del inmueble y a la boda; más lejos, la precisión de cualquier supuesto se vuelve muy baja, y el tope lo admite.
- (b) 12 meses, como Flujo.
  *En su planificación:* más simple, pero no responde «¿cómo estaremos al recibir el inmueble?» si es en más de un año.
- (c) Hasta que termine el crédito más largo (hasta 40 años).
  *En su planificación:* ven todo el crédito, pero 30 años de «otros gastos» fijos y sin inflación no dicen nada útil.

**C-6 · En Yo, ¿la proyección resta su parte de lo de Nosotros?** (FR-082)

*Ejemplo.* El arriendo ($2.400.000), la administración y la cuota de vivienda son de Nosotros. A Ana le tocan $1.894.179 al mes. Si su proyección de Yo no los resta, su saldo sube como si no pagara nada de la casa.

- **(a) Recomendada. Sí, en una línea propia y rotulada**: «tu parte de lo de Nosotros» (por el reparto de cada recurrencia y la responsabilidad de cada crédito), con el supuesto visible «pagas tu parte desde tus cuentas», que pueden quitar. Su parte del patrimonio y de las deudas de Nosotros va en un bloque aparte, sin sumarse a lo propio (como en Patrimonio y Flujo). Beto no ve nada de esto.
  *En su planificación:* el saldo de Yo es realista; la cifra propia y la compartida siguen sin mezclarse.
- (b) No: Yo proyecta solo lo propio, y lo compartido se ve solo en Nosotros.
  *En su planificación:* el saldo de Yo se ve casi $1.900.000 al mes más alto de lo que de verdad les quedaría.
- (c) Por quien paga: cada uno resta el total de lo que paga él.
  *En su planificación:* si Beto paga el arriendo entero, su saldo baja $2.400.000 y el de Ana nada, aunque después se liquiden; mezcla el Balance con la proyección.

**C-7 · ¿Qué proyecta Nosotros?** (FR-080)

*Ejemplo.* En Nosotros están el crédito de vivienda, el inmueble sobre planos, el CDT de los dos y los gastos de la casa. Pero ninguno de los ingresos es de Nosotros (el ingreso es privado).

- **(a) Recomendada. Deudas, patrimonio y compromisos de Nosotros, mes a mes, sin saldo proyectado**, porque Nosotros no tiene ingresos registrados; lo dice: «sin ingresos compartidos registrados». Cómo llega cada uno a pagar lo compartido se ve en su Yo, con «tu parte» (C-6).
  *En su planificación:* ven cómo baja la deuda de vivienda y sube el patrimonio de los dos, sin un saldo de Nosotros que solo bajaría.
- (b) Además, un saldo de las cuentas de Nosotros con una «entrada mensual» que ustedes escriben como supuesto en el escenario («cada uno pone $1.500.000»).
  *En su planificación:* sirve si usan una cuenta conjunta; es una cifra más que mantener.
- (c) Usar como entrada lo que cada uno declara para «Lo de Nosotros» en la Distribución mensual.
  *En su planificación:* no escriben nada nuevo, pero esa cifra es para repartir el mes, no siempre un depósito en una cuenta común, y se leería como un ingreso compartido.

## Bloque 2 · Qué se puede probar en un escenario

**C-8 · ¿Qué se puede cambiar en un escenario?** (FR-061)

*Ejemplo.* «¿Y si viajamos por $6.800.000 en febrero?», «¿y si pierdo el salario desde febrero?», «¿y si abono $4.000.000 al crédito?», «¿y si compramos con un crédito de $200.000.000 al recibir el inmueble?».

- **(a) Recomendada. Una lista cerrada de diez ajustes:** cambiar o quitar un ingreso; un ingreso nuevo (mensual o único: un segundo empleo, una prima, un arriendo); incluir un ingreso condicional; un gasto único o en cuotas (viaje, boda, remodelación); un gasto mensual nuevo o cambiado; un abono extra a un crédito; un crédito supuesto; un aporte a una meta (existente o supuesta, como «Boda»); un bien o el valor supuesto de un bien (el inmueble entregado); e invertir un importe. Todo en pesos enteros y con fechas.
  *En su planificación:* cubren todas las preguntas de su propuesta (§3) sin convertir Juntia en una hoja de cálculo; cada ajuste se entiende solo.
- (b) Solo cambios de ingresos y gastos (sin créditos, bienes ni inversiones).
  *En su planificación:* más simple, pero no responde «abonar o invertir» ni «comprar el inmueble con crédito».
- (c) Ajustes libres: cualquier cifra en cualquier mes.
  *En su planificación:* máxima libertad, pero es una hoja de cálculo; nada evita contar dos veces lo mismo.

**C-9 · Para «abonar al crédito o invertir», ¿puede un escenario suponer un rendimiento? ¿Y una valorización de un bien?** (FR-062)

*Ejemplo.* Beto tiene $4.000.000. Si los abona a su crédito al 10,8 %, a diciembre de 2031 debería $61.040.009 en lugar de $67.719.740. Si los invierte a una tasa que **él supone** de 9 % E.A., la inversión valdría $6.154.457. Juntia muestra las dos columnas y no dice cuál conviene.

- **(a) Recomendada. Sí, solo con una tasa que ustedes escriben**, en el ajuste «invertir» y en la valorización de un bien. Sin tasa escrita, 0 %. Se rotula «tasa que supones; Juntia no la conoce ni la sugiere». El rendimiento se calcula al cierre de cada mes, truncado al peso.
  *En su planificación:* pueden comparar con la tasa que les ofrece su banco o su fondo, y la tasa es visiblemente suya.
- (b) Sin tasas: «invertir» es guardar el dinero al 0 % y los bienes no se valorizan.
  *En su planificación:* nada que suponer, pero la comparación siempre favorece abonar, porque la alternativa no rinde nada.
- (c) La comparación «abonar o invertir» queda fuera de v1.
  *En su planificación:* solo el simulador de Créditos, que ya existe, para ver el abono solo.

**C-10 · Inmueble sobre planos: ¿las cuotas a la constructora suben el valor del inmueble en la proyección?** (FR-041)

*Ejemplo.* El inmueble de Nosotros vale hoy $30.000.000 (lo pagado). Faltan 6 cuotas de $1.640.000. Cada cuota sale del bolsillo, pero el dinero no se pierde: pasa al inmueble.

- **(a) Recomendada. Sí, si ustedes lo marcan.** En Proyecciones pueden marcar que la recurrencia «Cuota inicial constructora» paga el inmueble; entonces cada cuota proyectada baja el saldo (o «tu parte») y sube el valor del inmueble lo mismo: en junio de 2027 llegaría a $39.840.000. La marca vive solo en Proyecciones; no cambia la recurrencia ni el inmueble real. Sin marca, el valor se queda quieto y un aviso lo dice.
  *En su planificación:* el patrimonio proyectado no «cae» por pagar el inmueble, que es lo que de verdad pasa.
- (b) No: el inmueble conserva su valor declarado; las cuotas solo bajan el saldo, con una nota fija.
  *En su planificación:* más simple, pero el patrimonio proyectado se ve $9.840.000 más bajo de lo que sería en junio.

**C-11 · Un inmueble de inversión (arriendo), ¿cómo entra?** (FR-063)

Flujo pasó esto a Proyecciones (40.12).

*Ejemplo.* Desde marzo de 2027, Ana recibiría un arriendo de $1.800.000 y pagaría $250.000 de administración; en abril el inmueble estaría desocupado.

- **(a) Recomendada. Con los ajustes de siempre**: el arriendo como ingreso nuevo de quien lo recibe (en su Yo, porque el ingreso es privado), la administración, el predial y los seguros como gastos mensuales, y la vacancia como meses sin arriendo. La proyección muestra el efecto en el saldo y el patrimonio. **Sin una cifra de «rentabilidad»** en v1.
  *En su planificación:* ven cuánto cambia su saldo con el arriendo (+$1.300.000 a abril en el ejemplo), sin un porcentaje que parezca una promesa.
- (b) Además, una cifra de rentabilidad bruta y neta por inmueble.
  *En su planificación:* un número más, que depende de una valorización y de una vacancia que nadie conoce, y que en Nosotros tendría que usar un ingreso privado.

**C-12 · Varios ahorros a la vez: ¿cómo se proyectan las metas?** (FR-050)

*Ejemplo.* Ana aporta $300.000 al mes al fondo de emergencia (ya programado) y prueba $800.000 al mes para el Viaje y $500.000 para una Boda.

- **(a) Recomendada. Cada meta por su lado**, con los importes que ustedes escriben, y el mes en que llegaría a su objetivo en copy condicional: «con estos supuestos, Viaje llegaría en junio de 2027; el fondo de emergencia, en diciembre de 2028; la Boda, en abril de 2030». **Juntia no reparte ni decide cuál va primero.** Lo apartado no se resta del saldo (sigue en sus cuentas), y si pasa del saldo proyectado, un aviso neutro lo dice.
  *En su planificación:* la prioridad es suya, y ven el efecto de cambiarla moviendo importes.
- (b) Juntia reparte un ahorro mensual total entre las metas según una prioridad que ustedes ordenan (primero llena una, luego la otra).
  *En su planificación:* menos cifras que escribir, pero Juntia aplicaría una regla de reparto que parece una recomendación.
- (c) Las metas no entran en Proyecciones.
  *En su planificación:* no responde «¿cuánto tardaría en recuperar el fondo de emergencia?».

## Bloque 3 · Guardar, comparar y avisar

**C-13 · ¿Se guardan los escenarios?** (FR-064)

*Ejemplo.* Ana arma «Viaje en febrero» hoy y quiere volver a verlo el mes que viene, cuando ya haya confirmado su prima.

- **(a) Recomendada. Sí, solo sus supuestos** (nombre, horizonte y ajustes), nunca los resultados. Al abrirlo otro día, se recalcula con los datos de ese día. Los de Yo son de su dueño; los de Nosotros, de los dos, y los dos los editan (con aviso si los dos guardan a la vez). Hasta 10 por contexto; se pueden borrar.
  *En su planificación:* el escenario sigue vivo y al día; nunca muestra una cifra vieja como si fuera de hoy.
- (b) No se guardan: se arman, se miran y se pierden al salir, como el simulador de Créditos.
  *En su planificación:* nada que mantener, pero hay que rearmar cada «¿y si…?» cada vez.
- (c) Se guardan con sus resultados congelados, como una foto.
  *En su planificación:* pueden ver «lo que pensábamos en diciembre», pero una cifra vieja se confunde fácilmente con una de hoy.

**C-14 · ¿Cómo se comparan los escenarios?** (FR-065)

*Ejemplo.* Ana quiere ver la base, «Viaje» y «Sin salario desde febrero» juntos.

- **(a) Recomendada. La base y hasta dos escenarios del mismo contexto a la vez**, en la misma gráfica y en una tabla al final del horizonte, con la diferencia frente a la base dicha en palabras («con Viaje, el saldo proyectado a abril sería $6.800.000 más bajo que en la base»). Nunca uno de Yo contra uno de Nosotros, ni un orden por resultado ni un «mejor».
  *En su planificación:* comparan lo que quieren sin una gráfica ilegible ni un ganador.
- (b) Solo un escenario contra la base.
  *En su planificación:* más simple; para comparar «abonar» con «invertir» hay que ir y volver.

**C-15 · ¿Qué avisos muestra una proyección?** (FR-070)

*Ejemplo.* Sin salario desde febrero, el saldo proyectado de Ana bajaría de $0 en abril de 2027.

- **(a) Recomendada. Avisos descriptivos solo dentro de la proyección**, en copy condicional: el primer mes en que el saldo proyectado bajaría de $0 (en cada borde de la banda); el mes en que una meta llegaría a su objetivo; el saldo pendiente de cada crédito al final; meses con varios gastos extraordinarios; y lo apartado que pasa del saldo. Nunca en Inicio ni por notificación; sin rojo ni culpa.
  *En su planificación:* lo importante salta a la vista cuando miran, y no les persigue cuando no.
- (b) Sin avisos: solo la gráfica y la tabla.
  *En su planificación:* hay que encontrar el mes en que baja de cero mirando la tabla.
- (c) Como (a), y además en Inicio.
  *En su planificación:* una simulación aparecería junto a sus cifras reales, y se leería como un hecho.

**C-16 · ¿Dónde vive y cómo se llama?** (FR-003)

- **(a) Recomendada. «Proyecciones», en Plan (`/plan/proyecciones`)**, como Recurrentes, la Distribución, Créditos, Patrimonio y Flujo, con dos secciones: «Base» y «Escenarios». Inicio y la navegación no cambian. Desde el simulador de un crédito, un botón «Llevar a un escenario».
  *En su planificación:* todo lo de planificar está junto, y el simulador de Créditos conecta con los escenarios.
- (b) Como una tercera sección dentro de Flujo.
  *En su planificación:* una ruta menos, pero mezcla lo registrado de Flujo con lo simulado en la misma pantalla.

---

## Lo que sale de las respuestas (para el gestor, no para preguntar)

- Con todas en (a): ADR-025 queda como está (Propuesto) y pasa a Aceptado con el GO definitivo de GPT. Cuatro tablas pequeñas (supuestos de la base, marcas de C-10, escenarios y ajustes), cuatro escrituras y una lectura nueva ([data-model.md](data-model.md)).
- Con C-13 (b): no hay tablas de escenarios; quedan dos (supuestos de la base y marcas), y el Plan y las Tasks se reducen.
- Con C-10 (b): no hay tabla de marcas.
- Con C-7 (b) o (c), C-9 (c) o C-12 (b): cambian ADR-025 §3 y §5, los casos E5, E6 y E7 y la política de copy; se reescriben antes del GO.
- Con C-1 (c) o C-2 (b): habría extrapolación del historial; choca con la 22.9 y con el alcance de Estadísticas y sugerencias, y necesitaría una enmienda explícita de los fundadores.
- Con C-15 (c): una cifra simulada fuera de la ruta; choca con FR-004 y con ADR-025 §5, y necesitaría una decisión de los fundadores sobre DEC-R17.
