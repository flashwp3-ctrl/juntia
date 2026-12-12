# Prompt de los comps · 009 Créditos y deudas (solo los patrones nuevos)

**Estado:** borrador para revisión (11 de diciembre de 2026), en el PR documental
de la spec (34.27.6). **No se pasa hasta el GO** de la revisión adversarial del
gestor y de GPT sobre este PR.

**Herramienta.** Como en la 008, los comps ya no se hacen en Claude Design: se
hacen como **artifact de diseño**, partiendo del artifact con el diseño actual
del proyecto. Alejandro le pasa este prompt a Claude; los agentes no publican el
artifact.

**Solo tres patrones nuevos** (spec, «Patrones de pantalla»; 34.27):

1. el detalle del crédito;
2. la tabla de cuotas;
3. la comparación del simulador.

La lista de créditos, el alta y la edición, las hojas de abono y de saldo del
extracto y los estados vacío, de carga y de error **reutilizan** los patrones
aprobados de Recurrentes, Metas y Anotar. No se dibujan, salvo como contexto
mínimo alrededor de un patrón nuevo.

**Jerarquía** (`AGENTS.md` §2): el maestro y sus decisiones, los ADR (ADR-022
cuando se acepte), `docs/design/` y `docs/GLOSSARY.md`, la spec 009 y, al
final, los comps. Los comps son **propuestas** `[P]`: no deciden el alcance ni
cambian un ADR. Si contradicen algo de más arriba, se corrigen.

**Datos ficticios.** Usa a Sara y Tomás, las personas del sistema de diseño. Las
cifras salen del caso S1 de `contracts/casos-sinteticos.md`, que es ficticio, y
así cuadran entre sí.

## Qué se pega

Todo el bloque «Prompt», tal cual, en una conversación con Claude que pueda abrir
el artifact de referencia y publicar artifacts.

## Prompt

```text
Haz los comps de tres patrones nuevos de CRÉDITOS de Juntia como un ARTIFACT DE
DISEÑO, con una mesa de trabajo (artboard) por pantalla y estado.

REFERENCIA VISUAL OBLIGATORIA: el artifact con el diseño actual de Juntia,
https://claude.ai/artifact/7jf4PyxAZb8S1Jm3cPoCma#artboard-10ff2c1220a1
Ábrelo antes de empezar y parte de él: tokens, tipografía, componentes,
navegación y las pantallas de Plan (Recurrentes, Metas, Distribución mensual).
Es la dirección I2 · Bosque & Arena, elegida y NO se reabre. Si no puedes
abrirlo, detente y dilo; no inventes el sistema.

QUÉ ES. Juntia es una app de finanzas para una pareja (Yo y Nosotros). «Créditos»
es una pantalla hija de Plan (como Recurrentes). Una persona registra un crédito
(hipotecario, de vehículo, de libre inversión) con tasa fija y cuota fija, y
Juntia le dice: cuánto debe hoy; cuánto de lo pagado fue interés, capital y
seguros; y qué cambia con un abono extraordinario a capital. No es un banco ni
asesoría financiera. Inicio no cambia.

QUÉ DIBUJAR. Solo estos tres patrones, cada uno a 390 px y a 1440 px, en claro y
en oscuro. La lista, los formularios y las hojas ya existen: no los rediseñes.

09·1 DETALLE DEL CRÉDITO (Yo). Crédito «Apartamento», $95.000.000 al 10,8 % E.A.
a 180 cuotas. Hoy van 24 cuotas pagadas.
- Saldo de hoy: $89.085.668, con su origen: «calculado» o «según extracto del
  12 de noviembre».
- Próxima cuota (25): $1.038.358 = interés $764.623 + capital $273.735 (+
  seguros, si hay). El desglose de la cuota es el centro del patrón.
- Pagado hasta hoy **según la tabla, con pagos puntuales**, por componente:
  capital, interés y seguros. Es un supuesto, no un registro: el rótulo lo dice
  (FR-056).
- Fecha estimada de terminación y cuotas restantes (156). Siempre con la
  palabra «estimada».
- Acciones: registrar un abono, declarar el saldo del extracto, simular, ver la
  tabla, editar.
- Recurrencia vinculada («Cuota apartamento», en Recurrentes), con las cuotas
  **registradas en Juntia**, que son las únicas que se muestran como
  realizadas.
Estados de 09·1:
  a) normal;
  b) recién registrado desde un punto de partida, con lo anterior «sin
     desglosar», sin cifras;
  c) saldo del extracto desactualizado (más de 3 meses), con su fecha, en tono
     informativo y no alarmante;
  d) la cuota del banco no cuadra con la tasa: un aviso que no bloquea;
  e) el banco informó otra cuota tras un abono: invita a revisar la recurrencia
     vinculada y nunca la cambia sola;
  f) crédito pagado;
  g) Nosotros: el mismo crédito de la pareja, con la «responsabilidad acordada»
     50/50 y la parte de cada uno del saldo y de la cuota, rotulada como acuerdo
     informativo; los abonos con su autor (Sara, Tomás).
NOTA FIJA donde se muestra el capital pagado: «El capital de cada cuota sigue
contando como gasto del mes». Redáctala mejor si puedes, sin cambiar el sentido.

09·2 TABLA DE CUOTAS. 180 filas: número, fecha, capital, interés, seguros, cuota
y saldo después.
- Tres clases, sin depender solo del color (FR-056, FR-101): **vencida según
  la tabla** (supuesta, con pagos puntuales; NUNCA con «Pagada» ni un check de
  hecho), **futura** y, al lado de una fila, la marca de que esa cuota está
  **registrada en Juntia** desde la recurrencia. Propón cómo se ve una cuota
  vencida sin registro, sin alarma: Juntia no sabe si se pagó.
- La próxima cuota está marcada.
- Un abono aparece como una línea propia entre la cuota 24 y la 25.
- La última cuota es distinta (absorbe el redondeo: $1.038.287) y se explica en
  una línea.
- A 390 px: sin scroll horizontal de la página. Propón cómo leer cinco columnas
  de importes: filas que se expanden, columnas prioritarias o lo que mejor
  funcione en el sistema.
- A 1440 px: tabla real, con el encabezado fijo.
- Muestra también el tramo «sin desglosar» de un crédito con punto de partida.

09·3 COMPARACIÓN DEL SIMULADOR. Simular un abono de $4.000.000 tras la cuota 24,
SIN registrarlo.
- Dos alternativas lado a lado (a 390, una encima de otra o con un selector):
    Reducir plazo: la cuota sigue en $1.038.358; termina en 167 cuotas en lugar
      de 180; intereses que se dejarían de pagar: $10.355.042.
    Reducir cuota: la cuota baja a $991.735; siguen 180 cuotas; intereses que se
      dejarían de pagar: $3.273.151.
- También un abono mensual (por ejemplo $300.000 al mes): solo el estado con los
  supuestos a la vista; no hace falta calcularlo.
- Los supuestos a la vista: tasa, cuota, fecha del abono, que no hay prorrateo
  por días y que el banco puede calcular distinto.
- Copy SIEMPRE condicional: «Con estos supuestos, terminarías en…». Nunca una
  fecha afirmada, nunca «te conviene», nunca una opción preseleccionada ni
  marcada como recomendada.
- Una salida clara: «Esto no se guarda». Y la acción de registrarlo como abono
  real, que lleva a la hoja de abono existente.

TEXTOS PROHIBIDOS en las tres: «te alcanza», «puedes pagarlo», «disponible»,
«ahorrarás» como certeza, «te conviene», «recomendado», «Total gastado», «deuda
del hogar», «total del hogar». Sin culpa ni alarmas.

PRIVACIDAD. En Nosotros solo aparecen créditos de Nosotros. Nada del Yo de Sara
o de Tomás aparece en Nosotros: ni totales, ni recuentos, ni una pista. No
existe un «total del hogar».

SISTEMA. Iconos solo Phosphor. Contraste AA. Estados con icono y texto.
Objetivos de 44 × 44. Texto al 200 % sin scroll horizontal ni importes
cortados. Movimiento reducido respetado. Cifras en pesos enteros con punto de
miles («$1.038.358»).

PREGUNTAS VISUALES (respóndelas con una propuesta; las deciden los fundadores):
D-1 ¿El desglose de la próxima cuota es una barra, una lista o ambas?
D-2 ¿Cómo se lee la tabla a 390 px?
D-3 ¿El simulador es una hoja, una pantalla o un panel del detalle a 1440?
D-4 ¿Dónde vive la nota de que el capital sigue contando como gasto?
D-5 ¿Cómo se ve la responsabilidad acordada sin parecer una deuda entre ellos?

ENTREGA. Un solo artifact con una mesa por patrón, estado, ancho y tema,
nombradas 09·1a-390-claro, etc., y una mesa final con las respuestas a D-1 a D-5.
```

## Criterios de aprobación

Los aplican **los fundadores** al ver los comps, como en la 007 y la 008.

1. **Cobertura.** 09·1 (estados a–g), 09·2 y 09·3, cada uno a 390 y 1440 px, en
   claro y oscuro (FR-100).
2. **Desglose legible.** Interés, capital y seguros se leen sin depender del
   color (FR-101).
3. **Copy.** Fecha «estimada», simulador condicional y nada de los textos
   prohibidos (FR-081, FR-085; DEC-R17).
4. **La limitación de la 28.10** se dice donde aparece el capital pagado
   (FR-064).
5. **Ausencia ≠ cero.** Lo «sin desglosar» no lleva «$0» ni guion (DEC-R01;
   FR-041).
6. **Privacidad.** Nada de Yo en Nosotros; la responsabilidad acordada no parece
   una deuda entre ellos ni toca Balance (FR-071 a FR-075).
7. **La recurrencia** nunca se edita sola; solo se ofrece revisarla (FR-053).
8. **Sistema.** I2 sin reabrir, Phosphor, AA, 44 × 44 y texto al 200 %.
9. **Preguntas.** D-1 a D-5 respondidas o anotadas como pendientes.
10. **Lo que no deciden.** Ningún comp cambia la spec, ADR-022 ni una decisión.
11. **Supuesto ≠ realizado** (F178-03). Ninguna cuota ni componente calculado
    con el supuesto de pagos puntuales se ve como un pago hecho; lo registrado
    en Juntia se distingue (FR-056).

## Lo que sigue

1. GO de la revisión adversarial y de GPT sobre este PR; los fundadores lo
   fusionan.
2. Alejandro pasa el bloque «Prompt» a Claude, que hace el artifact.
3. Un PR documental con `design-comps.md` y las capturas, y la aprobación de los
   fundadores con su texto literal. Es el paso 2 del Plan y condición del PR B.
