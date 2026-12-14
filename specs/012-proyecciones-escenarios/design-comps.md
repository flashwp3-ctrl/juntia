# Comps de diseño · 012 Proyecciones y escenarios (12·1 a 12·3)

**Estado: aprobados** por los fundadores el 14 de diciembre de 2026, con la
opción (a) en P-1 a P-9 (maestro, decisión 46). Es el paso 3 del
[Plan](plan.md) y condición del PR B. La aprobación no verifica ninguna `[V]`.
Las capturas no se rehacen: `12-fin-preguntas.png` muestra las preguntas tal
como se hicieron.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor: el maestro y sus decisiones
(la 43 para esta spec); ADR-025 y los ADR que cita, con los contratos de dinero y
privacidad; `docs/design/`, `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`; la spec
012; estos comps. Los comps **no deciden el alcance** y no modifican un ADR, la
spec ni una decisión: si un comp contradice algo de arriba, manda lo de arriba.
En este archivo `[P]` significa **propuesta** y `[V]`, **verificación
pendiente** (maestro §15.9). **Todos los importes son ficticios.**

## Dónde están

En `comps/`: 93 capturas PNG, una por mesa, con su SHA-256 en
`comps/SHA256SUMS.txt`. Cada estado va a **390 y 1440 px**, en **claro y
oscuro**, con el nombre `12-1a-390-claro.png` y sus variantes. La última,
`12-fin-preguntas.png`, resume las preguntas. No hay artifact publicado.

| Mesa | Qué muestra | Cifras |
| --- | --- | --- |
| 12·1a | Yo con banda, a abril de 2027: punto de partida, gráfica, supuestos, aviso, mes a mes, lo que entra y sale (con «tu parte» en su línea), metas y «tu parte» aparte | E1 |
| 12·1b | Yo sin «otros gastos del mes», con su aviso | E1b |
| 12·1c | Nosotros: sin saldo, «sin ingresos compartidos registrados», inmueble, patrimonio, compromisos y parte de cada uno | E6 |
| 12·1d | Sin punto de partida: cada componente por separado, sin total | E1g |
| 12·1e | El saldo baja de $0 | E3 |
| 12·1f | Saldos desactualizados | E10b |
| 12·1g | Vacío | FR-002 |
| 12·1h | Horizonte de 3 meses, con las metas que no llegarían dentro de él | E1 |
| 12·1i | Horizonte de 60 meses, año a año, con el mes en que llegaría una meta | E1, E7 e ilustrativas |
| 12·2a | Lista de escenarios | — |
| 12·2b | Escenario nuevo, sin ajustes | E1 |
| 12·2c | Varios ajustes, con su resultado y los supuestos | E8 |
| 12·2d | Un ajuste sin efecto | E10c, E10e |
| 12·2e | Un ajuste cuya fecha ya pasó | E10d |
| 12·2f | Tope de 10 escenarios | — |
| 12·2g | Conflicto de edición en Nosotros | E6 |
| 12·2h y 12·2i | Selector de tipo: once en Yo, seis en Nosotros | — |
| 12·2j | Las once hojas, a ancho de 390 y como modal en 1440; la de «Gasto mensual» lleva el rechazo por periodos que se cruzan | E1d a E7 |
| 12·3a | La base y dos escenarios, con la diferencia descrita | E2, E3 |
| 12·3b | Abonar o invertir, con columnas y la tasa supuesta rotulada | E5 |
| 12·3c | Un escenario igual a la base | E1 |
| 12·3d | Un escenario que baja de $0 | E3 |

## Cómo se hicieron

En local, como los de la 009 a la 011: la cabecera de los comps aprobados de la
011 (kit con los tokens de I2 Bosque & Arena, Brygada 1918, Onest, Spline Sans
Mono, Phosphor, primitivos y estilos) se copió tal cual, y lo nuevo de la 012 va
en su bloque de estilos y componentes. Las fuentes, React, Babel y los íconos se
cargan de las mismas direcciones públicas que usa esa cabecera. La gráfica es SVG
propio. No se tocó `src/` ni `supabase/`.

La fuente está en `comps/src/` con extensión `.txt` para que el PR siga siendo
documental: `comps-012.html.txt`, `serve.mjs.txt` (puerto 5183) y
`shoot.mjs.txt` (usa el Playwright de `@playwright/cli` instalado globalmente;
`?g=1`, `2`, `3` o `f` dibuja un grupo). Para usarla, copien la carpeta fuera del
repo y quiten el `.txt`.

**Comprobado sobre las mesas finales:**

- auditoría automática: 0 desbordes horizontales dentro de cada marco y 0
  acciones de menos de 44 px (las pestañas de un selector miden 38 px más el
  relleno de 3 px);
- búsqueda en el texto de las mesas: 0 apariciones de «disponible», «libre»
  (salvo el nombre del crédito «Libre inversión»), «te alcanza», «puedes»,
  «margen», «seguro», «conviene», «mejor», «deberías», «recomend…», «llegará»,
  «terminará», «ganador», «faltante», «sobrante», «déficit» ni «excedente»;
- reproducción: al volver a capturar, 92 de los 93 PNG salen idénticos byte a
  byte; `12-2i-1440-oscuro.png` cambia en 1 píxel, en 1 nivel de color.

La revisión visual fue por muestreo en hojas de contacto, no mesa por mesa.

## Qué propone cada comp

**12·1 · Proyección.** Hija de Plan, con el selector «Base · Escenarios». De
arriba abajo a 390: horizonte, avisos que condicionan la lectura, la cifra
principal con la marca «Proyectado», la gráfica, los supuestos abiertos, los
avisos, el mes a mes, lo que entra y sale, las metas y «tu parte» aparte. A
1440, gráfica y tablas a la izquierda; supuestos, avisos, metas y «tu parte» a
la derecha.

- **La gráfica.** Saldo, deudas y patrimonio en un mismo eje. Cada serie tiene
  trazo, forma de punto y trama propios, además del color. El punto sólido es el
  de hoy; lo demás va punteado.
- **El patrimonio va como banda, no como línea.** El Plan (R10) dice «líneas
  punteadas» para la deuda y el patrimonio, pero en E1 el patrimonio es un rango:
  una sola línea sería su punto medio, que ADR-025 §5 no admite. En Nosotros es
  un valor exacto y va como línea.
- **La tabla equivalente** está siempre visible: tabla a 1440 y un bloque por
  mes a 390.

**12·2 · Editor.** Nombre, horizonte, ajustes (cada uno con su resumen y un
botón de acciones), «Añadir ajuste», guardar y borrar, y al lado el resultado y
los supuestos. El ajuste sin efecto y el vencido van con borde punteado, ícono y
texto. Con 10 escenarios, el botón de crear se cambia por una explicación, no
por un control apagado.

**12·3 · Comparación.** La base y hasta dos escenarios en la misma gráfica, una
magnitud a la vez, y una tabla al final del horizonte. La diferencia se dice en
palabras. Las columnas van en el orden en que la persona las elige. En «abonar o
invertir» no hay veredicto y la tasa del 9 % lleva su rótulo.

## Reglas que los comps no rompen

| Regla | Dónde se ve |
| --- | --- |
| Cada cifra proyectada dice «proyectado» o «con estos supuestos» (FR-101) | Marca «Proyectado», títulos y avisos |
| Los supuestos, a la vista sin abrir nada (FR-100) | 12·1 y 12·3; en 12·2, al lado del resultado |
| La banda son dos extremos, sin punto medio (ADR-017 §2) | Gráficas y tablas |
| Sin punto de partida no hay saldo ni total de patrimonio (FR-040) | 12·1d |
| Lo propio y «tu parte» nunca se suman (FR-082) | 12·1a |
| Nosotros sin saldo, con el supuesto de que pagan desde Yo (FR-080) | 12·1c, 12·2g |
| Los aportes a metas no bajan el saldo (FR-022) | 12·1, hoja «Aporte a una meta» |
| Sin ganador, orden por resultado ni consejo (DEC-R17) | 12·3 |
| Ninguna tasa propuesta por Juntia (FR-062) | Hojas y 12·3b |
| Saldo negativo con su signo, sin rojo (C-15) | 12·1e, 12·3a, 12·3d |
| Nada depende solo del color (FR-102) | Trazo, forma, trama, ícono y texto |

## Cifras

Las de los casos se copiaron de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md). Estas son
**propias del comp**: no son resultados esperados y el PR A no debe usarlas.

- **Derivadas por suma o resta de cifras de los casos:**
  - patrimonio de hoy de Ana ($23.057.770) en la gráfica;
  - 12·1b: los meses anteriores a abril (E1b solo da abril);
  - 12·1e y 12·3: el patrimonio mes a mes con E3 y con «Viaje», y el saldo de
    «Viaje» en marzo;
  - 12·3a y 12·3d: la diferencia de $18.600.000 con «Sin salario»;
  - 12·3b: la diferencia de deuda de $6.679.731;
  - fechas de terminación estimada de S6 (febrero de 2029) y de la vivienda
    (noviembre de 2038, la cuota 167 de S2), y el saldo de S6 al cierre de 2027
    y 2028.
- **Ilustrativas, solo para ver la forma:**
  - 12·1i: el saldo y el patrimonio de diciembre de 2027 a diciembre de 2031
    repiten el neto mensual de E1, sin pagos anuales ni semestrales y sin sumar
    la cuota que se libera;
  - 12·3b: los puntos de la gráfica entre 2027 y 2030 (E5 da el inicio y el
    final).
- **E3 como base (12·1e):** E3 es un escenario. El comp lo dibuja como la base
  de una persona cuya recurrencia «Salario» termina en enero de 2027.
- **Inventadas:** los nombres «Ajustes de enero», «Viaje e ingreso»,
  «Remodelación», «Moto» y «Crédito de Beto»; los recuentos de la lista de
  escenarios; la fecha del cambio sin guardar de 12·2g (1 jul 2027; el importe
  es de E6).

El horizonte de 12·1a es abril de 2027 («Otro mes») porque E1 llega hasta ahí.
El valor por defecto sigue siendo 12 meses (Plan R6).

## Lo que no se dibujó

Reutiliza lo aprobado: los estados de carga y de error y las hojas de los
supuestos de la base (grupos, «otros gastos», marca del inmueble).

Tienen comportamiento en la spec y **no aparecen como mesa**. No son estados
mínimos del Plan, pero el PR B los necesita:

- la línea **«aportado a lo de Nosotros»** de un abono de Yo a un crédito de
  Nosotros (FR-066, E9b);
- el aviso de abono recortado al saldo (E5e);
- el aviso de lo apartado que pasa del saldo (FR-051, E7b) y un escenario de
  varias metas (E7);
- el aviso de meses con varios gastos extraordinarios (C-15);
- la instancia vencida del mes en curso (E1e), Nosotros sin la marca (E6b),
  «invertir» sin tasa (E5b) y una comparación en Nosotros;
- el resumen de lo que cae después del horizonte fuera de los créditos (FR-023;
  solo aparece como texto en una hoja y en 12·2c);
- el botón «Llevar a un escenario» del simulador de la 009.

`[V]` sin medir en los comps: texto al 200 %, contraste AA, foco con teclado,
lector de pantalla, movimiento reducido, CLS y los anchos entre 360 y 1440 que
no son 390 ni 1440. En oscuro, la opción elegida de los selectores se distingue
poco; viene del kit aprobado y conviene medirlo en el PR B.

Los nombres visibles («Proyecciones», «Base», «Escenarios», «Punto de partida»,
«Otros gastos del mes», «Ajuste», «Tasa que supones») entran en
`docs/GLOSSARY.md` en el PR B, si se aprueban (FR-103).

## Preguntas para los fundadores · respondidas: (a) en las nueve

Son de presentación: ninguna cambia cifras, alcance, spec ni ADR-025. La opción
**(a)** era la recomendada, es la dibujada y es la que eligieron los fundadores
(decisión 46).

### 12·1 · Proyección

- **P-1 · Cómo se ve la gráfica.**
  - **(a) Una sola gráfica con saldo, deudas y patrimonio.** *Recomendada:* se
    ven juntas y la pantalla es más corta. *En la práctica:* en el teléfono, con
    cifras muy distintas, las bandas se ven delgadas.
  - (b) Tres gráficas pequeñas, una debajo de otra. *En la práctica:* cada una
    se lee mejor, pero hay que desplazarse más para compararlas.
- **P-2 · Dónde van los supuestos en el teléfono.**
  - **(a) Justo después de la gráfica, todos abiertos.** *Recomendada:* primero
    ven la respuesta y enseguida de qué depende. *En la práctica:* el mes a mes
    queda bastante abajo.
  - (b) Antes de cualquier cifra. *En la práctica:* nadie ve un número sin leer
    de dónde sale, pero cada visita empieza con una lista larga.
- **P-3 · El mes a mes cuando miran 36 o 60 meses.**
  - **(a) Año a año, con «Ver los 60 meses».** *Recomendada:* cinco filas se leen
    de un vistazo. *En la práctica:* para un mes concreto hay que tocar un botón.
  - (b) Los 60 meses seguidos. *En la práctica:* todo a la vista, pero en el
    teléfono la pantalla se vuelve muy larga.
- **P-4 · Cómo se elige hasta dónde mirar.**
  - **(a) Botones 3, 6, 12, 36 y 60 meses y «Otro mes».** *Recomendada:* cambiar
    es un toque. *En la práctica:* en el teléfono ocupan dos filas.
  - (b) Una lista desplegable. *En la práctica:* ocupa menos, pero son dos toques
    y no se ven las opciones.

### 12·2 y 12·3

- **P-5 · Qué pasa al abrir un escenario.**
  - **(a) Los ajustes y el resultado en la misma pantalla.** *Recomendada:*
    cambian algo y ven el efecto ahí mismo. *En la práctica:* en el teléfono el
    resultado queda debajo de los ajustes.
  - (b) Primero el resultado, y los ajustes detrás de «Editar». *En la práctica:*
    más limpio para mirar, pero un paso más para probar cambios.
- **P-6 · Cómo se elige el tipo de ajuste.**
  - **(a) Una lista agrupada con todos los tipos.** *Recomendada:* se ve lo que
    existe sin adivinar. *En la práctica:* en Yo hay que desplazarse un poco.
  - (b) Primero el grupo y después el tipo. *En la práctica:* listas cortas, pero
    un toque más y hay que saber en qué grupo está cada cosa.
- **P-7 · Si el escenario de Nosotros cambió mientras lo editaban.**
  - **(a) Mostrar lo guardado y dejar a la vista el cambio sin guardar, para
    volver a añadirlo.** *Recomendada:* no se pierde lo que escribieron y nada se
    sobrescribe. *En la práctica:* deciden ustedes si lo vuelven a poner.
  - (b) Solo avisar y volver a cargar. *En la práctica:* más sencillo, pero hay
    que escribir el cambio otra vez.
- **P-8 · La gráfica de la comparación.**
  - **(a) Una cifra a la vez: saldo, deudas o patrimonio.** *Recomendada:* tres
    opciones por una cifra se distinguen. *En la práctica:* para ver la deuda hay
    que tocar «Deudas».
  - (b) Las tres gráficas apiladas. *En la práctica:* todo a la vista, pero muy
    larga en el teléfono.
- **P-9 · Cómo se dice la diferencia con la base.**
  - **(a) En una frase, además de la tabla.** *Recomendada:* se entiende sin
    restar de cabeza. *En la práctica:* con dos escenarios son dos frases más.
  - (b) Solo una fila de diferencia en la tabla. *En la práctica:* más compacto,
    pero se lee como un puntaje entre opciones.
