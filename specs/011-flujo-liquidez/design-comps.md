# Comps de diseño · 011 Flujo y liquidez (11·1 a 11·3)

**Estado: aprobados** el 12 de diciembre de 2026 por los fundadores, con el
literal «Sí, con las (a)» (Alejandro, en nombre de los dos); el gestor transmitió
su texto. Con esa respuesta, las diez preguntas P-1 a P-10 quedan **decididas en
la opción (a)**, la que dibujan los comps. El maestro lo registra como la
**decisión 42** (P-*n* es la 42.*n*). Con ella queda hecho el paso 3 del Plan y
la condición del PR B (PR #190). Las capturas y sus hashes no cambiaron con la
aprobación. La aprobación visual **no verifica** las `[V]`, que siguen abiertas.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor:

1. el maestro y sus decisiones (la 40 y la 42 para esta spec);
2. ADR-024 · Flujo y liquidez, y los ADR que cita, con los contratos de dinero y
   privacidad;
3. el sistema de diseño de `docs/design/` y las convenciones de
   `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`;
4. la spec 011;
5. los comps.

Los comps **no deciden el alcance**, y **un comp no modifica un ADR**, ni la
spec, ni una decisión: si un comp contradice algo de más arriba, manda lo de
arriba y el comp se corrige en la implementación. En este archivo, `[P]` significa
**propuesta** y `[V]`, **verificación pendiente** (maestro §15.9).

## Dónde están

En [comps/](comps/README.md): 73 capturas PNG, una por mesa, con el SHA-256 de
cada una en `comps/SHA256SUMS.txt` y la fuente en `comps/src/`. **La
implementación y el PR B se contrastan contra esas capturas**.
No hay artifact vivo que pueda diferir de ellas.

Cubren solo los tres patrones nuevos (spec, «Patrones de pantalla»; Plan, «Comps
que se piden»). El selector de mes, las listas de movimientos e instancias, los
importes previstos, las hojas de vincular una meta y de declarar el gasto
esencial y los estados de carga y de error reutilizan los aprobados y no se
dibujaron:

- **11·1 · Entra y sale**, estados a–i: Yo en el mes en curso, Nosotros, un mes
  futuro con la cuota según la tabla y un vencimiento, el posible doble registro,
  un mes pasado, la cuota inicial a la constructora con una cuota pasada sin
  resolver, un compromiso con rango sin ingresos registrados, salió más de lo que
  entró con solo estimados, y vacío;
- **11·2 · Dónde está el dinero**, a–d: Yo con los cuatro grupos, Nosotros con
  dos grupos vacíos, todo desactualizado, y sin cuentas;
- **11·3 · Cobertura teórica**, a–e: con cobertura (dos metas), sin gasto
  esencial, sin metas de emergencia, gasto esencial desactualizado y 0,0 meses.

Cada uno a 390 y 1440 px, en claro y oscuro, y una mesa final con las preguntas
P-1 a P-10.

## Cambios después de la aprobación

### 11·1i · Vacío, sustituido (16 de diciembre de 2026)

**Decisión de los fundadores, literal:** «Inclúyelos también» (16 de diciembre
de 2026), sobre los vacíos que la pasada visual de la auditoría UX dejó fuera de
VI1 a VI3 (decisión 51; PR #208). Con ella, el vacío de Entra y sale deja de
seguir el comp **11·1i** y pasa a la regla general de los estados vacíos de
`docs/design/` (HANDOFF, auditoría anti-slop):

- **Antes, en 11·1i:** ficha de 56 con radio 18, dentro de una tarjeta, y dos
  botones: «Anotar un movimiento» y «Crear una recurrencia».
- **Ahora:** ficha de 88 con radio 28 y el ícono de 42, sin la tarjeta, y **una**
  acción primaria, «Anotar un movimiento», la primera del comp y la que
  desbloquea el uso. «Crear una recurrencia» pasa a enlace de texto. El título,
  la explicación y la nota «Flujo solo lee…» no cambian, y no hay copy nuevo.
- **Lo que no cambia:** cuándo se muestra el vacío (FR-001; `model.ts`,
  «Vacío (11·1i)»). Solo aparece sin ningún dato del mes: ni movimientos reales,
  ni previstos, ni recurrentes, ni cuotas de la tabla, ni compromisos.

**El comp original se conserva** como referencia histórica:
`comps/11-1i-*.png`, con sus hashes en `comps/SHA256SUMS.txt`, sin editar. La
referencia vigente de este estado es la evidencia nueva, en
[`docs/audits/2026-12-visual-vi1-vi3/`](../../docs/audits/2026-12-visual-vi1-vi3/README.md):
`antes/flujo-vacio-*` (sobre `e7848b00`) y `despues/flujo-vacio-*`. Sus SHA-256
son estos:

| Archivo (`despues/`) | Píxeles | SHA-256 |
| --- | --- | --- |
| `flujo-vacio-1440-claro.png` | 1440 × 900 | `ce6fbc7a20e240d1384f69619cb0b2fbebf602d50a5af2d1157691f07b76169b` |
| `flujo-vacio-1440-oscuro.png` | 1440 × 900 | `3408cffac0d2f6904a086a4df93c19fefa72e74114467fa75ffe2b3f744d7d83` |
| `flujo-vacio-390-claro.png` | 780 × 1730 (390 a 2×) | `670dd740eb173d962556eb1068c0262bfaa91ebcfca82d0608bce566547fd32e` |
| `flujo-vacio-390-oscuro.png` | 780 × 1730 (390 a 2×) | `5b1e5ca40b2d10ca6eba0bde8865788d95748636ac97918a4fb31337bb34bf71` |

No hizo falta otro PR de diseño: la sustitución va en el mismo PR que la
implementa (#208).

## Cómo se hicieron: en local, como la 009 y la 010

La cabecera de los comps aprobados de la 010 (el kit de Recurrentes con los
tokens de I2 Bosque & Arena, Brygada 1918, Onest, Spline Sans Mono y Phosphor,
los primitivos y los estilos de la 010) se copió tal cual, y lo nuevo de la 011
se construyó con esos tokens. Los íconos son de Phosphor, la familia del wrapper
`AppIcon`. Las capturas salen de Playwright. No se tocó `src/` ni `supabase/` y
no se publicó ningún artifact.

**Un ajuste de contraste.** En los selectores de dos opciones, la opción no
elegida usa la tinta principal sobre el fondo hundido (`text-ink` sobre
`bg-sunken`), no la secundaria, que en claro no llega a AA. Es la misma regla
para cualquier texto sobre ese fondo: las marcas «Registrado» y «Teórica» también
van en la tinta principal.

## Qué muestra cada comp

### 11·1 · Entra y sale

Hija de Plan, en `/plan/flujo`. Arriba, el título «Flujo», el selector de las dos
secciones (P-1) y el selector de mes, con su marca («Mes en curso · hoy, 20 dic»,
«Mes pasado», «Mes futuro · 1 de 12»).

1. **Dos bloques que nunca se combinan.** «Ya pasó» (lo registrado hasta hoy):
   borde sólido, ícono de check y la marca «Registrado». «Por confirmar» (lo
   previsto que queda): borde punteado, ícono de reloj, la marca «Previsto» e
   importes en peso 500, como en Recurrentes. Se distinguen por borde, ícono y
   texto, no por color. A 1440 van lado a lado; a 390, uno encima del otro.
2. **«Ya pasó»:** «Entró» y «Salió» con su recuento; debajo, la diferencia
   descrita en una frase con su alcance («En lo tuyo (sin tu parte de Nosotros):
   entraron $5.465.523 más de lo que salió», P-2). Bajo la línea «Fuera de entró
   y salió», los abonos a créditos y lo apartado para metas, cada uno en su fila
   (P-3). A 1440, la lista de movimientos del mes.
3. **«Por confirmar»:** «Entra» y «Sale» con fijo y estimado por separado (b2);
   los ingresos condicionales en un recuadro «Aparte · no suma», con su
   condición; las **cuotas según la tabla del crédito** en su propia línea, con
   «En su propia línea: no entra en «Sale» ni se suma con ella», y los aportes
   programados, que no son salidas. A 390, «Ver las N instancias» (P-4); a 1440,
   la lista visible.
4. **Posible doble registro** (11·1d, F3b): dentro de la línea de la tabla, un
   aviso neutro que nombra la recurrencia «Cuota de la vivienda», dice que tiene
   el mismo importe y el mismo día y que no está vinculada, y lleva a Créditos
   (P-7). Las dos cifras ($3.788.358 y $1.038.358) quedan en líneas distintas y
   nada las suma.
5. **Compromisos con fin** (11·1f y 11·1g; C-15): un bloque propio bajo «Por
   confirmar», solo en el mes en curso (P-5). Cada compromiso es una tarjeta con
   su nombre, su frecuencia, quién paga y el reparto; «Desde este mes faltan 12
   cuotas», la suma ($18.000.000, o «entre $1.800.000 y $2.200.000» si es
   estimado) y «por confirmar · la última, el 10 de diciembre de 2027». **No hay
   total entre compromisos.** Las cuotas de meses pasados sin resolver van en un
   recuadro punteado aparte, sin importe, con «cuota 11 de 24», la fecha y «Ver en
   Recurrentes» (P-6). Una nota dice que lo que falta a la constructora no es una
   deuda y que el inmueble sigue en Patrimonio por lo pagado. En Yo no hay línea
   de «tu parte de lo que falta»; la de la cuota inicial vive en Nosotros.
6. **Un mes futuro** (11·1c, 11·1d): solo lo previsto («Previsto para enero») y,
   al lado, el aviso de un vencimiento sin importe («Vence CDT a 180 días · 15 ene
   2027. Es un aviso, no un ingreso») y lo registrado con fecha de ese mes.
7. **Un mes pasado** (11·1e): solo lo real y, en el lugar de «Por confirmar», la
   nota «1 por confirmar de noviembre» con «Ver en Recurrentes», sin importe.
8. **En Nosotros:** «Entró» dice «Sin ingresos compartidos registrados» y no hay
   diferencia; los aportes programados no aparecen (son privados hasta
   confirmarse).
9. **En Yo, al final y aparte, «Tu parte de lo de Nosotros»**, con el patrón
   aprobado en la 010 (39.4): borde punteado, «Aparte · no se suma a lo tuyo», lo
   que ya pasó y lo por confirmar (fijo y estimado).
10. **Vacío** (11·1i): para qué sirve, sin cifras ni $0, y que Flujo solo lee. **Sustituido** el 16 de diciembre de 2026 por la regla general de los vacíos: véase «Cambios después de la aprobación».

### 11·2 · Dónde está el dinero

La segunda sección de Flujo, sin selector de mes: es «a hoy».

1. **Cuatro grupos, siempre en el mismo orden** (P-8): «A la vista», «Con
   vencimiento», «De difícil disponibilidad» y «Sin indicar». Cada uno con su
   ícono, la suma rotulada «Saldos declarados», «El más antiguo, del …» y el
   recuento de desactualizados con la marca ámbar (ícono y texto). Un grupo sin
   cuentas dice «Ninguna cuenta», sin cifra.
2. **Cada cuenta**, con su tipo, la fecha de su saldo y, si aplica, la marca
   «Desactualizado · 45 días» o «Vence 15 ene 2027 · en 26 días». La cuenta sin
   saldo dice «Sin saldo · No suma» y lleva a Patrimonio.
3. **Apartado para metas**, dentro de la fila de su cuenta, con cada meta y su
   saldo. Si pasa del saldo declarado, una línea neutra con ícono de información
   lo dice (P-9); no hay cifra de lo que falta ni de lo que queda.
4. **Una nota** dice que los grupos no restan lo que está por confirmar ni lo
   apartado y que no hay un total: el total vive en Patrimonio.
5. **Con todo desactualizado** (11·2c), el aviso de la 010 con «Revisar saldos»
   va arriba; cada grupo sigue sumando con su fecha.
6. **En Yo, «Tu parte de lo de Nosotros»** por grupo (A la vista $175.001, Con
   vencimiento $6.000.000), aparte.
7. **Sin cuentas** (11·2d): lleva a Patrimonio; la cobertura sigue, porque no
   depende de las cuentas.

A 1440, los grupos a la izquierda; la cobertura, tu parte y la nota a la derecha.

### 11·3 · Cobertura teórica

Una tarjeta al final de «Dónde está el dinero». A 390 se ve la pantalla desplazada
hasta ella; a 1440, la pantalla completa con la tarjeta en cada estado.

- **a** · Dos metas de emergencia (F8b): «2,0 meses», la marca «Teórica» y «de
  gasto esencial, en teoría. Es una división, no una garantía.» (P-10). Debajo,
  las metas con su saldo y su cuenta, el gasto esencial con su fecha y
  «Cambiar», y **los dos supuestos** numerados: que el gasto esencial de cada mes
  es el declarado, y que el dinero de esas metas se puede usar. Las marcas de la
  cuenta (lo apartado pasa del saldo) van como notas y no cambian la cifra.
- **b** · Sin gasto esencial (F8c): sin cifra, la invitación a declararlo («Lo
  decides tú; Juntia no lo calcula de tus gastos») y el botón.
- **c** · Sin metas de emergencia (F8f): «Sin cobertura», no 0,0, y un enlace a
  Metas, sin recomendar ahorrar.
- **d** · Gasto esencial de 96 días (F10): la marca de desactualizado en su fila
  y una nota; la cifra se calcula igual (1,3).
- **e** · Una meta de emergencia con saldo $0 (F8e): «0,0 meses», en tinta
  normal.

En Nosotros (11·2b, F8d): «0,3 meses», «Gasto esencial que declararon», con su
autor.

## Reglas que los comps no rompen

| Regla | Dónde se ve |
| --- | --- |
| Lo previsto y lo real nunca se suman, restan ni comparan (FR-020; 29.4; ADR-024 §2) | 11·1a: $9.650.000 (entró + entra fijo) y $1.530.000 (entra fijo − sale fijo) no aparecen; no hay «cierre estimado» |
| Fijo y estimado por separado; nunca el punto medio (FR-014) | Todas las líneas de «Por confirmar» y «tu parte» |
| Las cuotas según la tabla en su propia línea, sin total con Recurrentes (FR-030; A1) | 11·1c y 11·1d; en d, $4.826.716 no aparece |
| Un abono no es un gasto (FR-032; F1b) | 11·1a: con el abono de $1.000.000, «Salió» sigue en $1.084.477 y la diferencia en $5.465.523 |
| Un aporte no es una salida (FR-016; DEC-G04) | «Apartado para metas» y «Aportes programados», en sus filas |
| Una línea por compromiso, sin total; lo pasado aparte (FR-018; C-15) | 11·1f y 11·1g |
| La diferencia lleva su alcance y no es alarma (FR-021; C-5) | 11·1a, e y h; en h, «salió $350.000 más de lo que entró», en tinta normal |
| «Tu parte de lo de Nosotros» aparte y sin sumar (FR-072; C-2) | 11·1a, c, g, h y 11·2a; los $3.083.657 de a no aparecen |
| Ningún grupo resta nada ni hay total de grupos (FR-042) | 11·2a: $30.280.000 no aparece |
| Lo apartado que pasa del saldo, en tono neutro, sin «libre» ni faltante (FR-052) | 11·2a y c: ni $1.250.000 ni −$1.350.000 |
| Cada saldo con su fecha y su marca; los viejos siguen sumando (FR-043) | 11·2a y c |
| La cobertura es «teórica», con sus supuestos; sin metas, no es 0,0 (FR-060 a FR-064) | 11·3 |
| Ninguna cifra de «disponible», «libre», «te alcanza», «margen», «excedente» ni «sobrante» (FR-090; DEC-R17) | En ninguna pantalla (comprobado sobre el texto de las 72 mesas) |
| `total_destinado_neto` no aparece ni hay «Total gastado» (DEC-G04; FR-089) | En ninguna pantalla |
| La ausencia no es $0 (DEC-R01) | «Ninguno registrado», «Sin ingresos compartidos registrados», «Nada por confirmar», «Ninguna cuenta», «Sin saldo», «Sin declarar» |
| Nada depende solo del color (FR-101) | Borde, ícono y texto en «Ya pasó» y «Por confirmar»; marcas con ícono y texto |

## Preguntas para los fundadores · decididas

Eran propuestas `[P]`. Los fundadores las decidieron el 12 de diciembre de 2026
con el literal «Sí, con las (a)»: **las diez quedan en la opción (a)**, la
recomendada y la que dibujan los comps (decisión 42). Ninguna cambia el alcance
de la spec ni ADR-024: son decisiones de presentación. Se conservan las
alternativas como registro.

| # | Decisión (opción a) |
| --- | --- |
| P-1 (42.1) | Las dos secciones de Flujo se cambian con un selector de dos opciones bajo el título |
| P-2 (42.2) | La diferencia de lo real es una frase dentro de «Ya pasó», con su alcance y en tinta normal |
| P-3 (42.3) | Abonos y lo apartado para metas van en «Ya pasó», bajo «Fuera de entró y salió», cada uno en su fila |
| P-4 (42.4) | A 390, los totales visibles y la lista con «Ver las N instancias»; a 1440, la lista abierta |
| P-5 (42.5) | Los compromisos con fin, en un bloque propio bajo «Por confirmar», solo en el mes en curso |
| P-6 (42.6) | Las cuotas pasadas sin resolver, aparte, sin importe, con enlace a Recurrentes |
| P-7 (42.7) | El posible doble registro, como aviso neutro en la línea de la tabla, con «Revisar en Créditos» |
| P-8 (42.8) | Los cuatro grupos siempre; el vacío dice «Ninguna cuenta», sin cifra |
| P-9 (42.9) | Lo apartado que pasa del saldo, en una línea neutra con ícono de información, sin ámbar |
| P-10 (42.10) | La cobertura, grande, con «Teórica» y los dos supuestos siempre visibles |

### Las preguntas tal como se presentaron

### 11·1 · Entra y sale

- **P-1 · Cómo se pasa de «Entra y sale» a «Dónde está el dinero».**
  - **(a) Un selector de dos opciones bajo el título**, como el de Yo y
    Nosotros. *Recomendada:* cada sección cabe en su pantalla y se llega a la
    otra con un toque. *En la práctica:* en el teléfono no hay que desplazarse por
    todo el mes para ver los saldos.
  - (b) Una sola página larga con las dos secciones seguidas. *En la práctica:*
    todo a la vista de una vez, pero a 390 la página se vuelve muy larga.
- **P-2 · Cómo se muestra la diferencia entre lo que entró y lo que salió.**
  - **(a) Una frase dentro de «Ya pasó»**, con su alcance («En lo tuyo (sin tu
    parte de Nosotros): entraron $5.465.523 más de lo que salió») y en tinta
    normal, también cuando salió más. *Recomendada:* es lo que eligieron en C-5
    («descrita en palabras») y no parece un saldo. *En la práctica:* nadie la
    confunde con dinero en una cuenta.
  - (b) Una cifra con signo en su propia fila («+$5.465.523»). *En la práctica:*
    se lee más rápido, pero se parece a un saldo o a un «disponible».
- **P-3 · Dónde van los abonos a créditos y lo apartado para metas.**
  - **(a) En «Ya pasó», bajo la línea «Fuera de entró y salió»**, cada uno en su
    fila. *Recomendada:* están junto a lo del mes y la línea dice que no cambian
    «Salió». *En la práctica:* ven todo lo que se movió en el mes en un solo
    bloque.
  - (b) En una tarjeta aparte, debajo de los dos bloques. *En la práctica:* más
    separados, pero se pierden de vista en el teléfono.
- **P-4 · La lista de instancias por confirmar, en el teléfono.**
  - **(a) Los totales visibles y la lista con «Ver las N instancias».**
    *Recomendada:* la pantalla responde primero «cuánto» y deja el detalle a un
    toque. *En la práctica:* el mes se lee de un vistazo; a 1440 la lista va
    abierta.
  - (b) La lista siempre abierta. *En la práctica:* se ve todo, pero un mes con
    muchas recurrencias empuja «tu parte» muy abajo.
- **P-5 · Dónde y cuándo se ven los compromisos con fin** (como la cuota inicial a
  la constructora).
  - **(a) En un bloque propio bajo «Por confirmar», solo al mirar el mes en
    curso.** *Recomendada:* «desde este mes» siempre quiere decir el mes de hoy y
    no se confunde con el mes que están mirando. *En la práctica:* para ver lo que
    falta de la constructora, vuelven al mes en curso; en los otros meses cada
    cuota sigue apareciendo en su mes.
  - (b) En todos los meses, siempre contado desde el mes en curso. *En la
    práctica:* está siempre a la vista, pero en marzo diría «desde este mes»
    contando desde diciembre.
- **P-6 · Las cuotas de meses pasados que quedaron sin resolver.**
  - **(a) Aparte, sin importe**, con «cuota 11 de 24», la fecha y «Ver en
    Recurrentes». *Recomendada:* es lo mismo que hace la nota de un mes pasado
    (FR-023) y nadie la suma a la línea. *En la práctica:* les recuerda que hay
    algo por confirmar y los lleva a resolverlo.
  - (b) Con su importe, sin sumarlo. *En la práctica:* más información, pero dos
    importes de la misma recurrencia, uno al lado del otro, invitan a sumarlos.
- **P-7 · El aviso de posible doble registro.**
  - **(a) Un aviso neutro dentro de la línea de la tabla**, con el nombre de la
    recurrencia, por qué aparece y «Revisar en Créditos». *Recomendada:* dice qué
    pasa y dónde resolverlo, sin descontar nada. *En la práctica:* si es la misma
    cuota, la vinculan desde el crédito y el aviso desaparece.
  - (b) Solo un ícono con una palabra. *En la práctica:* ocupa menos, pero no
    dice qué recurrencia ni qué hacer.

### 11·2 y 11·3

- **P-8 · Los grupos sin cuentas.**
  - **(a) Los cuatro siempre, en el mismo orden**; el vacío dice «Ninguna
    cuenta», sin cifra. *Recomendada:* la pantalla siempre tiene la misma forma y
    enseña las cuatro clases. *En la práctica:* en Nosotros verán dos grupos con
    «Ninguna cuenta».
  - (b) Ocultar los grupos vacíos. *En la práctica:* menos ruido, pero la
    pantalla cambia de forma según lo que haya.
- **P-9 · Cuando lo apartado para metas pasa del saldo de la cuenta.**
  - **(a) Una línea neutra con ícono de información**, en la fila de la cuenta.
    *Recomendada:* FR-052 pide tono neutro, sin culpa; suele pasar porque el saldo
    está viejo. *En la práctica:* lo ven sin que parezca un error.
  - (b) La marca ámbar de advertencia. *En la práctica:* se nota más, pero se lee
    como un problema.
- **P-10 · Cómo se ve la cifra de la cobertura.**
  - **(a) Grande, con «Teórica» y los dos supuestos siempre visibles.**
    *Recomendada:* FR-062 pide los supuestos a la vista; así la cifra nunca se lee
    sola como una garantía. *En la práctica:* la tarjeta es más alta.
  - (b) Pequeña, con los supuestos en un «¿Cómo se calcula?» que se abre. *En la
    práctica:* más compacta, pero la cifra queda sin sus supuestos a primera
    vista.

## Cifras

Todas son ficticias. Las de los casos se copiaron de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) sin recalcular:

- **11·1a:** F1, el abono de F1b y «tu parte» de Ana de F2.
- **11·1b:** F2 y el abono de F3. **11·1c:** F4. **11·1d:** F3b y F4.
  **11·1e:** F5. **11·1f:** F11a y F11g. **11·1g:** F11e y «tu parte» de
  F11a ($750.000). **11·1h:** «tu parte» de Beto de F2.
- **11·2a:** F6, F6b, F7b y F8a. **11·2b:** F6b y F8d. **11·2d:** F8a.
- **11·3:** F8b, F8c, F8f, F10 y F8e.

**Propias del comp:** en 11·1g, el importe registrado de la Matrícula de diciembre
($1.000.000, dentro de su rango; F11e no lo da); en 11·1h, lo propio de Beto
(entró $2.800.000, salió $3.150.000, sus movimientos y el gas estimado de $60.000
a $95.000; los casos no tienen lo privado de Beto); en 11·2c, las fechas de los
saldos (con los saldos de F6); en 11·2b, los autores de las fotos de las dos cuentas, el nombre «Emergencias de la casa» y la
fecha y el autor del gasto esencial de Nosotros, y en 11·1e, «tu parte» de
noviembre, que no se dibujó porque F5 no la da (en la implementación aparece igual
que en 11·1a).

## Cómo se revisaron

- **Contenido:** las reglas de la tabla de arriba, FR-001 a FR-101 en lo que se
  ve, y el inventario de estados de `plan.md`, «Comps que se piden».
- **Copy:** el texto de las 72 mesas de pantalla, buscado con Playwright: 0
  apariciones de «disponible», «te alcanza», «margen», «excedente», «sobrante»,
  «cubierta», «puedes», «tienes para», «faltante» ni «Total gastado». «Libre»
  aparece solo en el nombre del crédito «Libre inversión» de la 009, y «deuda»,
  solo para decir que lo que falta de un compromiso no lo es.
- **Mecánica:** una auditoría con Playwright de cada mesa, sin desbordes
  horizontales y sin acciones de menos de 44 px (0 y 0).
- **Reproducción:** volver a capturar la fuente da los mismos PNG byte a byte.

## Notas para la implementación

El PR B las recoge **sin otra ronda de diseño**. No cambian el alcance.

1. **Texto al 200 %, contraste AA** (la marca ámbar, la tinta secundaria y los
   importes previstos, sobre todo en oscuro), **foco con teclado, lector de
   pantalla, movimiento reducido y CLS**: no se midieron en los comps; van a la
   verificación del PR B con Playwright y axe (FR-100). La regla de `text-ink`
   sobre `bg-sunken` aplica a todo el PR B.
2. **Los nombres visibles** que se aprueben aquí («Flujo», «Entra y sale»,
   «Dónde está el dinero», «Ya pasó», «Por confirmar», «Fuera de entró y salió»,
   «Cuotas según la tabla del crédito», «Compromisos con fin», «Apartado para
   metas», «Saldos declarados», «Gasto esencial», «Cobertura teórica») entran en
   `docs/GLOSSARY.md` en el PR B (FR-004, FR-092).
3. **Lo que no se dibujó** y reutiliza lo aprobado: Nosotros vacío (el patrón de
   10·1f), lo registrado con fecha futura en el mes en curso (F1c: una lista
   «Registrado con fecha futura · no suma» dentro de «Ya pasó», ya prevista en el
   componente), lo retirado de metas (una fila más bajo «Fuera de entró y
   salió»), el aviso `paidRule` de un crédito pagado (el de la 009), las hojas de
   vincular una meta y de declarar el gasto esencial, y los estados de carga y de
   error (con el error claro de la política de coherencia, F188-01).
4. **Las fechas en 11·2 van en la fuente normal.** En los comps, la fecha del
   saldo bajo cada cuenta («18 dic 2026») sale en la fuente monoespaciada
   (Spline Sans Mono), heredada de la fila de la 010. En la implementación va en
   la fuente normal (Onest), con cifras tabulares si hace falta. Pedido del
   gestor al aprobar los comps; no cambia nada más.
5. **El Plan nombraba un `design-prompt.md`.** No hizo falta: como en la 009 y la
   010, los comps se hicieron en local con el kit aprobado, y este archivo
   cumple su papel.
