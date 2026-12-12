# Comps de diseño · 010 Cuentas, activos y patrimonio (10·1 a 10·3)

**Estado: aprobados** el 12 de diciembre de 2026 por los fundadores, con el
literal «Sí, con las (a)» (Alejandro, en nombre de los dos); el gestor transmitió su
texto. Con esa respuesta, las diez preguntas P-1 a P-10 quedan **decididas en la
opción (a)**, la que dibujan los comps. El maestro lo registra como la
**decisión 39** (P-*n* es la 39.*n*). Con ella quedan hechos T019, el paso 3 del
Plan y la condición del PR B (PR #185). La aprobación visual **no verifica** las
`[V]`, que siguen abiertas.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor:

1. el maestro y sus decisiones (la 37 para esta spec);
2. ADR-023 · Cuentas, bienes y patrimonio, y los ADR que cita, con los contratos
   de dinero y privacidad;
3. el sistema de diseño de `docs/design/` y las convenciones de
   `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`;
4. la spec 010;
5. los comps.

Los comps **no deciden el alcance**, y **un comp no modifica un ADR**, ni la spec,
ni una decisión: si un comp contradice algo de más arriba, manda lo de arriba y el
comp se corrige en la implementación. En este archivo, `[P]` significa
**propuesta** y `[V]`, **verificación pendiente** (maestro §15.9).

## Dónde están

En [comps/](comps/README.md): 49 capturas PNG, una por mesa, con el SHA-256 de
cada una en `comps/SHA256SUMS.txt` y la fuente en `comps/src/`. **La
implementación y el PR B se contrastan contra esas capturas.** No hay artifact
vivo que pueda diferir de ellas.

Cubren solo los tres patrones nuevos (spec, «Patrones de pantalla»; 34.27.6,
punto 3). Las listas, los formularios de alta y edición, la hoja de una foto, el
historial y los estados de carga y de error reutilizan los aprobados y no se
dibujaron:

- **10·1 · Resumen del patrimonio**, estados a–f: Yo de Ana (sin deudas, una
  cuenta sin saldo y su parte de lo de Nosotros), Nosotros, con datos
  desactualizados, neto negativo, Yo vacío y Nosotros vacío;
- **10·2 · Revisar saldos**, a–c: todo desactualizado, una mezcla con una cuenta
  sin saldo, y el aviso de F182-02 (la pareja actualizó un saldo mientras se
  revisaba);
- **10·3 · Un bien con su crédito**, a–c: con su crédito y participación, con el
  crédito pagado, y un inmueble sobre planos sin crédito.

Cada uno a 390 y 1440 px, en claro y oscuro, y una mesa final con las preguntas
P-1 a P-10.

## Cómo se hicieron: en local, como la 009

El proyecto de Juntia en Claude Design pasó a claude.ai y no acepta cambios. La
009 resolvió esto el 11 de diciembre de 2026 (gestor, según la 34.27): los comps
salen del kit aprobado y la dirección no cambia. Esta sesión siguió el mismo
camino: copió tal cual la cabecera de los comps aprobados de la 009 (el kit de
Recurrentes con los tokens de I2 Bosque & Arena, Brygada 1918, Onest, Spline Sans
Mono y Phosphor, y los primitivos) y construyó lo nuevo de la 010 con esos
tokens. Las capturas salen de Playwright. No se tocó `src/` ni `supabase/` y no se
publicó ningún artifact.

## Qué muestra cada comp

### 10·1 · Resumen del patrimonio

Hijo de Plan, en `/plan/patrimonio`. De arriba abajo:

1. **La cifra grande es el patrimonio neto a hoy**, con la fecha en el rótulo
   («Patrimonio neto · a hoy, 20 dic 2026»). Debajo, la resta en dos cajas
   iguales: **«Lo que tienes»** (en Nosotros, «Lo que tienen»), con «Cuentas y
   bienes» debajo, menos **«Deudas»**. Sin deudas vigentes, la caja dice
   «Ninguna», no $0 (FR-073). Una línea dice que es la suma de saldos y valores
   declarados, cada uno a su fecha, y cuántos elementos no tienen saldo y no
   suman.
2. **Con datos desactualizados**, un aviso dentro de la misma tarjeta: «4 datos
   desactualizados. Siguen sumando con su fecha…», con «Revisar saldos» (FR-042).
3. **Cuentas, Bienes y Deudas**, cada una en su tarjeta con lo que suma
   («Suma de saldos declarados», «Suma de valores declarados», «Saldo de capital
   a hoy»). Cada fila lleva ícono del tipo, nombre, tipo, la fecha de su foto y,
   en las cuentas, la disponibilidad («A la vista», «Vence 29 may 2027»). Un dato
   viejo lleva la marca «Desactualizado · 45 días», con ícono y texto. Una cuenta
   sin foto dice «Sin saldo» y ofrece «Agregar saldo». El crédito de la 009 dice
   su origen («Según la tabla, con pagos puntuales») y el bien al que está
   vinculado. Deudas enlaza a Créditos.
4. **En Nosotros**, una tarjeta «Parte de cada uno · informativa» con el neto de
   la parte de Ana y de Beto.
5. **La nota de las metas**: «Tus metas son apartados dentro de este dinero; no
   se suman» (FR-060).
6. **En Yo, al final y aparte**, «Tu parte de lo de Nosotros», en un bloque con
   borde punteado, bajo la línea «Aparte · no se suma a lo tuyo», con su propia
   resta (lo que tienen, deudas, neto) y un enlace a Nosotros.
7. **Vacíos**: en Yo, para qué sirve y las tres acciones (cuenta, bien, otra
   deuda), sin cifras; en Nosotros, que solo aparece lo que registren como de
   Nosotros y que lo de Yo de cada uno no se ve ni se suma ahí (FR-082).

A 1440, la cifra y la resta van en una fila; debajo, Cuentas y Bienes a la
izquierda y Deudas, la parte de cada uno, la nota de las metas y tu parte de lo
de Nosotros a la derecha. No es el móvil estirado.

### 10·2 · Revisar saldos

Una hoja desde abajo a 390 y un modal con una tabla a 1440. Arriba, el título, una
línea que dice que todo queda con fecha de hoy y se guarda de una vez, y el filtro
«Desactualizados» / «Todos». Cada fila tiene el ícono, el nombre, el saldo o el
valor vigente con su fecha (y su autor en Nosotros), la marca de desactualizado,
un campo de monto de **16 px** y el botón «Sin cambio». Al pie, el resumen
(«1 saldo nuevo · 1 sin cambio · 2 sin tocar, no se guardan») y un solo botón
(«Guardar 2 saldos»).

- **a** · Yo, todo desactualizado (P10): un borrador escrito, un «sin cambio»,
  un campo con el foco y una fila sin tocar.
- **b** · Yo, todos (P1): saldos al día, un saldo nuevo, un «sin cambio» y la
  cuenta sin saldo, que pide un «Primer saldo» y no ofrece «Sin cambio».
- **c** · **F182-02** (P2b; FR-025; Plan, R3). Arriba, un aviso: «No se guardó
  nada. Un saldo cambió mientras revisabas. Tus otros borradores siguen aquí.» La
  fila de «Ahorros» se marca con ícono, texto y borde («Cambió mientras
  revisabas»): Ana había marcado «sin cambio» sobre $3.050.000 del 10 dic 2026,
  Beto escribió $2.700.000 de hoy, y la fila muestra el saldo vigente nuevo con
  su autor y vuelve a quedar sin elegir. El borrador de $150.000 de «Billetera»
  se conserva y lo dice. El botón cuenta solo lo decidido («Guardar 1 saldo») y
  el pie dice que «Ahorros» no se guarda hasta que Ana elija.

### 10·3 · Un bien con su crédito

El detalle de un bien, hijo de Patrimonio. Arriba, el valor con su fecha y su
autor, y las acciones «Actualizar valor» y «Editar».

- **a** · Nosotros (P4, P5). La tarjeta «Con su crédito» dibuja la resta en tres
  líneas: valor estimado ($230.000.000, 1 ago 2026), menos el crédito de vivienda
  ($89.085.668, según la tabla, con pagos puntuales, a hoy), igual a **«Valor
  menos lo que se debe» con la marca «Estimado»** ($140.914.332). Una línea dice
  que es una estimación y que el crédito resta una sola vez, en Deudas. Luego la
  participación informativa (50/50, $115.000.000 cada uno), los datos (a nombre
  de, valor de compra informativo y el umbral de desactualización, 365 días) y el
  historial de valores, con una foto anulada tachada y marcada «Anulada».
- **b** · Nosotros, con el crédito pagado (P4b): «Sin deuda vigente vinculada»,
  el crédito con su marca «Pagado», sin resta.
- **c** · Yo de Beto, inmueble sobre planos (P8): cuenta lo pagado
  ($42.000.000); el precio del inmueble terminado ($310.000.000) va en gris con
  «Informativo · no suma»; la nota de que lo que falta pagarle a la constructora
  no se registra como deuda, y la de que las cuotas siguen siendo gastos
  (FR-035). Sin crédito vinculado, ofrece vincular uno.

## Reglas que los comps no rompen

| Regla | Dónde se ve |
| --- | --- |
| «Tu parte de lo de Nosotros» va aparte y sin sumar (FR-053; C-5) | 10·1a: lo tuyo ($11.430.000) y tu parte ($67.723.600) nunca se suman; los $79.153.600 no aparecen |
| Ninguna cifra de «disponible» ni «te alcanza» (FR-085; DEC-R17) | En ninguna pantalla. La disponibilidad es un dato de cada cuenta, sin subtotales (P-3) |
| Las metas no se suman, y lo dice una nota (FR-060) | 10·1a a d |
| Cada dato con su fecha y su marca de desactualizado (FR-041, FR-042) | Todas las filas; 10·1c con el recuento; 10·2 |
| «Valor menos lo que se debe» se rotula como estimado (FR-033) | 10·3a |
| Nada depende solo del color (FR-101) | Marcas con ícono y texto; clases con ícono y nombre; el neto negativo con su signo |
| Los campos de monto van a 16 px | 10·2, todos los campos |
| El aviso de F182-02 conserva los demás borradores (FR-025; R3) | 10·2c |
| «Activos» y «Pasivos» no aparecen (FR-087) | En ninguna pantalla |
| La ausencia no es $0 (DEC-R01; FR-073) | «Sin saldo», «Ninguna», «Ninguno» y los vacíos sin cifras |

## Preguntas para los fundadores · decididas

Eran propuestas `[P]`. Los fundadores las decidieron el 12 de diciembre de 2026
con el literal «Sí, con las (a)»: **las diez quedan en la opción (a)**, la recomendada y la
que dibujan los comps (decisión 39). Se conservan las alternativas como registro.

| # | Decisión (opción a) |
| --- | --- |
| P-1 (39.1) | El rótulo visible del total de cuentas y bienes es **«Lo que tienes» en Yo y «Lo que tienen» en Nosotros**, con «Cuentas y bienes» debajo |
| P-2 (39.2) | La cifra grande es el patrimonio neto, con la resta debajo |
| P-3 (39.3) | La disponibilidad es un dato en la línea de cada cuenta, sin subgrupos ni subtotales |
| P-4 (39.4) | En Yo, «Tu parte de lo de Nosotros» va en un bloque al final, con borde punteado y su propia resta |
| P-5 (39.5) | En Nosotros, una tarjeta informativa con el neto de la parte de cada uno |
| P-6 (39.6) | En Nosotros, la nota de las metas dice «Las metas de ustedes son apartados dentro de este dinero; no se suman»; en Yo sigue el texto fijo de FR-060 |
| P-7 (39.7) | «Sin cambio» es un botón conmutador al lado del campo, que se desactiva al escribir un importe |
| P-8 (39.8) | Todas las fotos del lote quedan con fecha de hoy; para otra fecha, la hoja de una foto de cada elemento |
| P-9 (39.9) | Con el crédito pagado, «Sin deuda vigente vinculada», sin resta |
| P-10 (39.10) | La parte de cada uno de «valor menos lo que se debe» no se muestra; la participación reparte solo el valor |

### Las preguntas tal como se presentaron

### 10·1 · Resumen

- **P-1 · El rótulo visible del total de cuentas y bienes (FR-087).** «Activos» y
  «Pasivos» son términos internos y no se muestran.
  - **(a) «Lo que tienes» en Yo y «Lo que tienen» en Nosotros**, con «Cuentas y
    bienes» debajo. *Recomendada:* es lenguaje de todos los días, completa la
    pregunta de la spec («¿cuánto tenemos y cuánto debemos?») y sigue el «tú» de
    Yo y el «ustedes» de Nosotros que ya usa la app.
  - (b) «Tienes» y «Tienen».
  - (c) «Cuentas y bienes».
  - (d) «A favor».
- **P-2 · La cifra grande.**
  - **(a) El patrimonio neto, con la resta debajo.** *Recomendada:* responde la
    pregunta completa en una cifra y deja ver de dónde sale.
  - (b) Las tres cifras del mismo tamaño.
- **P-3 · La disponibilidad de cada cuenta (FR-024; C-12).**
  - **(a) Un dato en la línea de cada cuenta, sin subgrupos ni subtotales.**
    *Recomendada:* un subtotal «a la vista» sería, en la práctica, una cifra de
    dinero disponible.
  - (b) Subgrupos por disponibilidad, sin subtotal.
- **P-4 · «Tu parte de lo de Nosotros», en Yo (FR-053).**
  - **(a) Un bloque al final, con borde punteado y su propia resta.**
    *Recomendada:* se ve completa y no se puede leer como parte de lo tuyo.
  - (b) Solo el neto de tu parte, con un enlace a Nosotros.
- **P-5 · La parte de cada uno, en Nosotros.**
  - **(a) Una tarjeta informativa con el neto de la parte de cada uno.**
    *Recomendada:* es la misma cifra que cada uno ve en su Yo, y los dos ven lo de
    Nosotros.
  - (b) No mostrarla en el resumen; solo en cada bien.
- **P-6 · La nota de las metas en Nosotros.** FR-060 fija el texto «Tus metas son
  apartados dentro de este dinero; no se suman».
  - **(a) En Nosotros, «Las metas de ustedes son apartados dentro de este dinero;
    no se suman»**, y el texto fijo en Yo. *Recomendada:* «tus» no corresponde a
    las metas compartidas. Elegida: la variante queda en FR-060 y entra en el
    módulo de copy en el PR B.
  - (b) El texto fijo de FR-060 también en Nosotros.

### 10·2 · Revisar saldos

- **P-7 · «Sin cambio».**
  - **(a) Un botón conmutador al lado del campo, que se desactiva al escribir un
    importe.** *Recomendada:* mide 48 px, lleva ícono y texto, y no deja
    contradicciones (un importe y «sin cambio» a la vez).
  - (b) Una casilla de verificación.
- **P-8 · La fecha de las fotos del lote.**
  - **(a) Hoy para todas, sin cambiarla en la hoja**; para otra fecha, la hoja de
    una foto de cada elemento. *Recomendada:* «sin cambio» ya es de hoy (FR-025) y
    la hoja se mantiene corta (SC-007).
  - (b) Una fecha común editable arriba de la hoja.

### 10·3 · Un bien con su crédito

- **P-9 · El bien con el crédito pagado.**
  - **(a) «Sin deuda vigente vinculada», sin resta.** *Recomendada:* una resta
    con $0 no dice nada y parece un dato.
  - (b) La resta con el saldo en $0.
- **P-10 · La parte de cada uno en «valor menos lo que se debe».**
  - **(a) No se muestra; la participación reparte solo el valor**, y la
    responsabilidad del crédito está en su detalle. *Recomendada:* la resta por
    persona mezclaría la participación del bien (50/50) con la responsabilidad del
    crédito (60/40).
  - (b) Mostrar la resta por persona.

## Cifras

Todas son ficticias. Las de los casos se copiaron de
[contracts/casos-sinteticos.md](contracts/casos-sinteticos.md) sin recalcular:

- **10·1a:** P1 y P6 (lo tuyo, $11.430.000; tu parte, $121.175.001,
  $53.451.401 y $67.723.600).
- **10·1b y 10·3a:** P4 y P5 (lo que tienen, $240.350.001; deudas, $89.085.668;
  neto, $151.264.333; partes, $67.723.600 y $83.540.733; diferencia,
  $140.914.332).
- **10·1d:** P3. **10·3b:** P4b. **10·3c:** P8. **10·2c:** P2b.
- **10·1c y 10·2a:** las fechas, los días y el recuento («4 datos
  desactualizados») son los de P10.

**Propias del comp:** los importes de 10·1c y 10·2a (P10 no los da; sin el
apartamento de P10, para no confundirlo con el de Nosotros); las fechas de
10·1d; los vencimientos de los CDT; los importes nuevos escritos en 10·2a y b;
el valor de compra, la titularidad y el historial de 10·3a y b (incluida la foto
anulada de $2.210.000); la fecha del pago en 10·3b, y el historial de 10·3c.

## Cómo se revisaron

- **Contenido:** las reglas de la tabla de arriba, FR-001 a FR-101 en lo que se
  ve, y el inventario de estados de `plan.md`, «Comps que se piden».
- **Copy:** ningún texto prohibido por FR-085 ni FR-087 en las pantallas.
- **Mecánica:** una auditoría con Playwright de cada mesa, sin desbordes
  horizontales y sin acciones de menos de 44 px (0 y 0).
- **Reproducción:** volver a capturar la fuente da los mismos PNG byte a byte.

## Notas para la implementación

El PR B las recoge **sin otra ronda de diseño**. No cambian el alcance.

1. **Texto al 200 %, contraste AA** (la marca ámbar, la tinta secundaria y los
   importes en gris, sobre todo en oscuro), **foco con teclado, lector de
   pantalla y CLS**: no se midieron en los comps; van a la verificación de la
   implementación con Playwright y axe (FR-100).
2. **10·2c y P2b.** En P2b, Beto escribe sobre «Ahorros» y «Billetera», que los
   casos atribuyen a Ana; en Yo de Ana, Beto no podría. El comp lo dibuja en
   Nosotros. Si P2b quería otro contexto, lo aclara el gestor; el mecanismo no
   cambia.
3. **El estado de 10·2 en el tope** ($999.999.999.999, R11) no se dibujó; el
   campo es el mismo.
4. **Los avisos de FR-031 y FR-036** (posible doble conteo y saldo de la
   constructora) salen al crear una otra deuda, en el formulario aprobado; no son
   patrones nuevos y no se dibujaron.
5. **Los nombres visibles** que se aprueben aquí entran en `docs/GLOSSARY.md` en
   el PR B (FR-004, FR-086).
