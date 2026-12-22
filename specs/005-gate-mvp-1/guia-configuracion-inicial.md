# Guía de configuración inicial · T092, primera sesión con datos reales

**Para:** los dos fundadores, en su primera sesión con datos reales (decisión 49, P4). **La prepara:** el gestor, a partir de la app tal
como está en producción (`e2e268a4`), y comprobada otra vez sobre `1cbee116`, `dd62fd79`, `3aa0f5ed`, `5ccaded4`, `e8d7a56f`, `b192acd5`, `ac642ee3` y `dca630a2`: ningún texto que cita cambió. Falta comprobarla con el SHA definitivo, el merge del arreglo del teclado (decisión 57). Las pantallas, los botones y los campos se nombran como aparecen en la interfaz
(`src/lib/copy/es.ts` y `src/app/(app)/`).

## Antes de empezar

- **Condición:** esta sesión solo empieza cuando las filas del grupo A de `evidence.md` («Antes del uso con datos reales») estén cerradas
  y los dos fundadores la autoricen (49.5). Hoy siguen `[PENDIENTE]` V3 en los teléfonos, V11, los hallazgos BLOQUEA de la auditoría de UX (decisión 51.2; los MOLESTA VI1 a VI3 de la 51.6 ya están corregidos y en producción con el #208)
  y 007-T050 (que no bloquea). Con el primer dato real empiezan a regir la copia semanal de los domingos (A1) y la copia previa a cada
  migración (32.4).
- **Regla P4: no se fabrican movimientos.** Se anota solo lo que de verdad ocurrió. Si un paso de la guía o un criterio de §4 pide algo que
  aún no pasó (una liquidación, un aporte, un gasto con meta), se deja **pendiente**, se anota en la tabla del final y se pide la decisión.
  Nada se inventa para cumplir un criterio.
- **Las cifras de esta guía son marcadores**, como `{saldo}` o `{cuota}`. Cada uno escribe las suyas en la app. Las cifras reales no se
  copian al gestor, al chat ni al repositorio.
- **Dónde:** en el móvil y en el escritorio, con las dos cuentas y dispositivos distintos (T092). Conviene alternar: unos pasos en el
  teléfono y otros en el computador.
- **Cierren la app del todo y vuelvan a abrirla, los dos, antes de empezar**, para que cargue la versión nueva. Si todavía
  no ven la pantalla de arranque nueva, borren la app de la pantalla de inicio y vuelvan a añadirla desde Safari.
- **Domicilios es una categoría nueva** y va después de «Restaurantes» en Anotar. La comida lista pedida por app va en «Domicilios»; el
  mercado pedido por app va en «Mercado»; salir a comer sigue en «Restaurantes» (decisión 56).
- **V3 en el iPhone, antes de esta sesión: nada se guarda.** El punto 16 de la lista del iPhone del #207 pide guardar un gasto de prueba
  con reparto 55/45. En producción **no se guardan movimientos ficticios** (precisión de GPT, 16 de diciembre de 2026): en V3 se revisan
  el formulario, los repartos y el resumen **sin guardar**, y después se descarta el borrador. La persistencia y la vuelta a 50/50 ya
  las cubren las pruebas automáticas.

### Yo y Nosotros: cómo elige la app

- El **selector de contexto**, con «Yo» y «Nosotros», está arriba a la derecha del encabezado en el móvil y en la barra lateral, debajo
  del logo, en el escritorio. Casi todas las pantallas crean en el contexto que esté elegido. El formulario lo dice en una línea, por
  ejemplo «Se registra en Yo: solo tú lo ves.» o «Queda en Nosotros: lo ven y lo actualizan los dos.». **Antes de guardar, lean esa
  línea.**
- **Hay tres excepciones**, donde el contexto es un campo del formulario: **Anotar** (el botón «+», «Anotar gasto»), con «Solo tú» o
  «Nosotros»; **«Nueva recurrencia»**, con «De quién es»: «Solo yo» o «La pareja»; y los atajos.
- **Yo** es privado: el otro no lo ve. **Nosotros** lo ven los dos. Los **ingresos son siempre privados**: se anotan en Yo, también con
  la pareja activa.
- **Nosotros necesita la pareja activa.** Mi cuenta (el avatar) → «Mi pareja». Si dice «Invita a tu pareja» o «Invitación pendiente»,
  hagan primero el paso 1.

**Quién:** en cada paso, «cada uno» quiere decir que cada fundador lo hace con su cuenta, en su Yo; «uno de los dos» quiere decir que
lo hace uno solo en Nosotros, con el otro mirando, y que el otro comprueba después que lo ve desde su cuenta.

---

## Paso 0 · Eliminar los 3 movimientos de prueba (P9)

Decisión de los fundadores, literal: «anulalos o dejalos ahi sabemos q son de prueba». **P9 se completa antes del primer registro real**: ningún dato real se anota antes de este paso.

- **Quién:** el fundador en cuya cuenta están: los 3 son privados (Yo) y no se ven desde la otra cuenta.
- **Cómo:** en la interfaz no hay un botón «Anular» para un movimiento: **«Eliminar» anula el movimiento y conserva su auditoría**
  (no lo borra de la base).
  1. Con el selector en **Yo**, ir a **Actividad** y tocar el movimiento. Se abre su detalle («Contexto: Yo · solo tú»).
  2. Abajo, **«Eliminar gasto»** (o «Eliminar ingreso»).
  3. El diálogo pregunta «¿Eliminar este gasto?» y avisa: «{título} · {monto}. Sale de tus totales, de Actividad y de la exportación.».
     Tocar **«Eliminar»**. Aparece «Gasto eliminado». No se puede deshacer.
  4. Repetir con los otros dos.
- **Comprobar:**
  - Actividad en Yo ya no los muestra, y los totales de Inicio en Yo no los cuentan.
  - Desde la otra cuenta, en Nosotros, no aparece nada de ellos.
  - El gestor registra la fecha, «3 eliminados: sí» y «totales sin ellos: sí», en la sección P9 de `evidence.md`, sin títulos ni montos.

## Paso 1 · La pareja

- **Quién:** uno de los dos invita; el otro acepta.
- **Solo si «Mi pareja» no dice «Con {nombre} · activa».**
  1. Mi cuenta → «Mi pareja» → **«Invitar a mi pareja»**.
  2. Escribir el «Correo de tu pareja» → **«Crear invitación»** → «Compartir enlace» o «Copiar enlace». El enlace vence a los 7 días y
     solo se muestra una vez.
  3. El otro abre el enlace, entra con su cuenta y toca **«Aceptar invitación»**.
- **Comprobar:** «Mi pareja» muestra «Pareja · 2 de 2 integrantes» en las dos cuentas, y el selector deja elegir Nosotros.

## Paso 2 · Cuentas y saldos (Patrimonio)

**Dónde:** Plan → **«Patrimonio»** («Cuánto tienes y cuánto debes, con la fecha de cada dato.»). El saldo es un **dato declarado con su
fecha**: no crea un gasto, un ingreso ni un movimiento.

| Qué | Yo (cada uno) | Nosotros (uno de los dos) |
| --- | --- | --- |
| Cuentas de ahorros, corrientes, efectivo, CDT, fondos, inversión, pensión voluntaria | Las cuentas que son solo de cada uno | Las cuentas conjuntas |
| Bienes («Vivienda», «Inmueble de inversión», «Inmueble sobre planos», «Vehículo», «Otro bien») | Lo que es solo de cada uno | Lo que es de los dos; después, «Editar participación», con partes que suman 100 |
| Otras deudas («Tarjeta de crédito», «Deuda informal», «Otra deuda») | Las de cada uno | Las de los dos |

1. Elegir el contexto en el selector.
2. **«Agregar»** (o, la primera vez, «Registrar una cuenta», «Registrar un bien» o «Registrar otra deuda»; en Nosotros, «Registrar algo de
   Nosotros»). Se abre «Agregar a Patrimonio».
3. «Qué es»: «Cuenta», «Bien» u «Otra deuda». Después «Tipo», «Nombre» (sin números de cuenta: basta con algo que lo reconozca, como
   «{banco} ahorros»), y en las cuentas, «Disponibilidad».
4. «Saldo de hoy (opcional)» `{saldo}`, o «Valor estimado (opcional)» `{valor}` en un bien, y la «Fecha del dato». **Guardar**.
5. Para varias cuentas a la vez, más adelante: **«Revisar saldos»** → «Guardar {n} saldos».

**Pendiente si no lo saben hoy:** un saldo que no tengan a mano se deja sin poner (es opcional) y se anota en la tabla del final.

**No duplicar los créditos en Patrimonio.** Un crédito se registra **solo en Créditos** (paso 6). Patrimonio ya lo resta como deuda,
con su saldo a la fecha (spec 010, FR-030), y un mismo peso no se cuenta dos veces (FR-064). Por eso:

- una hipoteca, un crédito de vehículo o uno de libre inversión **no** se registran además como «Otra deuda»;
- «Otra deuda» es para lo que no es un crédito de Créditos: una tarjeta, una deuda informal o un sobregiro (FR-031);
- si guardan como «Otra deuda» algo con el mismo nombre que un crédito del mismo contexto, Juntia avisa sin bloquear. El aviso compara
  nombres: con otro nombre no avisa y la deuda se contaría dos veces (FR-031 y FR-064). La responsabilidad de no repetirla es de quien
  registra;
- un bien vinculado a su crédito («Vincular un crédito») muestra su valor menos el saldo como dato informativo, y no cambia ninguna
  suma (FR-033).

## Paso 3 · Ingresos

**Los ingresos son privados: cada uno, en su Yo.** En Nosotros la app lo dice: «Los ingresos son privados: créalos en Yo.».

- **Un ingreso que ya ocurrió** (por ejemplo, el último pago de nómina, si cae dentro del periodo que quieren llevar): «+» →
  «Ingreso» → «Monto» `{monto}`, «Categoría» («Ingresos»), «Fecha» → **«Guardar ingreso»**.
- **El ingreso que se repite** va en el paso 4, como recurrencia de tipo «Ingreso».
- **No confundir** con la «Base del mes · opcional» de la Distribución mensual (paso 7): esa cifra es lo que cada uno indica para
  repartir, no un ingreso registrado.

## Paso 4 · Recurrentes

**Dónde:** Plan → **«Recurrentes»** → **«Crear recurrencia»** (en Nosotros, «Crear recurrencia de la pareja»). Formulario «Nueva
recurrencia».

| Qué | Dónde y quién |
| --- | --- |
| Ingresos que se repiten (nómina, honorarios) | **Yo, cada uno.** «Tipo»: «Ingreso»; «Clase»: «Habitual» o «Extraordinario»; «Certeza»: «Fijo», «Estimado» o «Condicional» |
| Gastos fijos personales (suscripciones, transporte) | **Yo, cada uno.** «Tipo»: «Gasto»; «De quién es»: **«Solo yo»** |
| Gastos fijos de la casa (arriendo o administración, servicios, mercado fijo) | **Nosotros.** Desde Yo con «De quién es»: **«La pareja»**, o desde Nosotros con «Crear recurrencia de la pareja». Después: «Responsable», «Quién suele pagar» y «Reparto» («50/50», «Porcentaje» o «Importe») |
| Aportes periódicos a una meta | Después de crear la meta (paso 6): «Tipo»: «Aporte a una meta» |

- Campos comunes: «Nombre», «Importe» (`{importe}`, «Fijo» o «Estimado» con «Mínimo» y «Máximo»), «Categoría», «Frecuencia» («Cada mes»,
  «Quincenal»…), «Día del mes», «Empieza» y «Fin». Revisar «Próximas fechas» antes de **«Crear recurrencia»**.
- **«De quién es» no se puede cambiar después** («Compartir es una decisión explícita.»). Decídanlo antes de guardar.
- **P4 aplica aquí:** si «Empieza» queda en el pasado, la app avisa «Las fechas que ya pasaron quedan por confirmar». Una fecha pasada
  se confirma en «Por confirmar» **solo si ese pago de verdad ocurrió**; si no, «Omitir esta vez». Lo más simple es que «Empieza» sea la
  próxima fecha real.

## Paso 5 · Apartamentos

**En Juntia no existe una sección «Apartamentos».** Un apartamento se representa con lo que ya hay:

- **El inmueble**, en Patrimonio (paso 2), como «Bien»: «Vivienda» si viven en él, «Inmueble de inversión» si lo arriendan, o
  «Inmueble sobre planos» si está en construcción (cuenta solo «Lo pagado hasta hoy»; las cuotas a la constructora siguen siendo gastos).
  En Yo o en Nosotros según de quién sea; si es de los dos, «Editar participación».
- **Su crédito hipotecario**, en Créditos (paso 6), y desde el bien, **«Vincular un crédito»**.
- **El arriendo que pagan**, como recurrencia de gasto (paso 4); **el arriendo que reciben**, como recurrencia de ingreso en el Yo de
  quien lo recibe (la rentabilidad del inmueble no está en v1; `docs/BACKLOG_MVP2.md`, «Ideas sin decidir»).
- **Administración, servicios e impuestos**, como recurrencias de gasto, con la categoría «Hogar».

### Inmueble sobre planos: cómo se cuentan los pagos

Lo que dicen la spec 010 (FR-034 a FR-036) y el maestro (28.10):

- **El bien** se registra como «Inmueble sobre planos» y cuenta solo por «Lo pagado hasta hoy» `{pagado}`. «Precio del inmueble terminado
  (opcional)» es informativo y no suma.
- **Lo que falta pagarle a la constructora no se registra como deuda** (FR-036): ni como «Otra deuda» ni como crédito. Si en ese contexto
  crean una «Otra deuda», Juntia lo recuerda con un aviso, sin bloquear.
- **Cada pago a la constructora es un gasto real**, que se anota con «+» cuando ocurre (28.10, opción a). Si antes reservaron el dinero
  en una meta, el pago se registra como gasto con «Cómo se pagó» → «Con una meta» (28.10, opción b). **Nunca se registra un pago ya hecho
  como un mero aporte a una meta** (28.10). Si el pago se repite, puede ser una recurrencia de gasto (paso 4).
- **El bien no se actualiza solo con esos gastos:** no los reclasifica ni los vincula (FR-035). Después de cada pago, quien lleva el bien
  abre el bien y usa «Actualizar lo pagado» con el total pagado `{pagado}` y su fecha. Es un dato declarado: no crea un movimiento.
- **Pagos anteriores a hoy:** no se anotan como gastos para cuadrar el bien (P4). Basta con poner en «Lo pagado hasta hoy» el total pagado
  a la fecha.

**Participación y reparto: no son lo mismo** (regla aprobada por los fundadores, decisión 51.8: «Sí, apruebo ambas»). Es una regla de
cómo registrar, sin cambios en la app:

- **La participación** del inmueble («Editar participación») representa **la propiedad**: de quién es y en qué parte.
- **El reparto** de cada gasto representa **la responsabilidad económica de ese pago concreto**: quién lo pagó y quién lo asume.
- Las dos pueden coincidir, pero no tienen que hacerlo, y la app no las iguala sola.
- Cada pago a la constructora se registra con su pagador real («Pagó») y su reparto real («Reparto»). El valor acumulado del inmueble se
  actualiza a mano con «Actualizar lo pagado». Así ninguna cifra se cuenta dos veces.
- **Ejemplo genérico:** un inmueble de Nosotros con participación `{p1}` % y `{p2}` %. Este mes un fundador paga solo la cuota `{cuota}`:
  se anota un gasto en Nosotros con «Pagó» ese fundador y el reparto que de verdad acordaron para ese pago (puede ser «50/50», o que lo
  asuma una sola persona), sin cambiar la participación. Después, en el bien, «Actualizar lo pagado» con el nuevo total `{pagado}`.

**La entrega del inmueble y el inicio de la hipoteca: `[PENDIENTE]`, no bloquea.** Mientras no se acuerde cómo evitar el doble conteo, esa
transición **no se registra**: el bien sigue como «Inmueble sobre planos» con lo pagado hasta hoy, y la hipoteca no se crea en Créditos
hasta que se acuerde la regla. Se retoma cuando se acerque la entrega real.

## Paso 6 · Créditos y metas

### Créditos

**Dónde:** Plan → **«Créditos»** → **«Registrar un crédito»**. El contexto viene del selector: «Se registra en Yo: solo tú lo ves.» o
«Se registra en Nosotros: lo ven los dos.».

- **Yo, cada uno:** los créditos que solo son de cada uno. **Nosotros, uno de los dos:** los que asumen juntos (después, «Responsabilidad
  acordada · informativa» → «Cambiar el acuerdo»).
- Campos: «Nombre» (sin número de obligación), «¿Desde dónde lo registras?» («Desde el saldo de hoy» es lo habitual), «Saldo de hoy»
  `{saldo}` y «Fecha del saldo», «Tasa efectiva anual (%)» `{tasa}`, «Cuota del banco» `{cuota}`, «Cuotas restantes» `{n}`, «Seguros y
  cargos al mes (opcional)», «Fecha de la próxima cuota», «Día de pago (opcional)». **«Registrar el crédito»**.
- **Al registrar el primer crédito real**, comparen el primer extracto con la tabla de Juntia («Ver la tabla»); es una salvedad de la 009
  y se anota en la tabla del final. No se registra ningún abono que no haya ocurrido.

### Metas

**Dónde:** **Metas** → **«Crear meta»**. El contexto viene del selector: «Será una meta personal: solo tú la ves.» o «Será una meta
compartida: la ven y aportan los dos.».

- §4 pide **una meta individual y una compartida**: una personal en el Yo de uno de los dos y una compartida en Nosotros, **si de verdad
  la tienen**. Si no, queda pendiente.
- Campos: «Nombre», «Tipo de meta», «Objetivo» `{objetivo}`, «Fecha objetivo (opcional)». **«Crear meta»**.
- **Aportes:** dentro de la meta, «Registrar aporte» → «Monto del aporte» `{aporte}`, «Cómo lo apartas» («Apartado en Juntia» o
  «Transferencia declarada»), «Fecha». **Solo los que ya hicieron.** §4 pide aportes de los dos: si hoy no hay un aporte real de cada
  uno, queda pendiente.

## Paso 7 · Distribución mensual

**Dónde:** Plan → **«Distribución mensual»** → **«Crear la distribución de {mes}»** en Yo, o **«Crear la distribución de Nosotros»** en
Nosotros. Es opcional: «Reparte tu mes entre lo que te importa.».

- **Yo, cada uno:** «Base del mes · opcional» `{base}`, y el reparto en «Día a día», «Compromisos recurrentes», «Provisiones y metas
  privadas» y «Otro». En **«Lo de Nosotros»** va «Lo que planeas destinar a lo común»: **la pareja verá esa cifra, no la base**.
- **Nosotros, uno de los dos:** «Día a día», «Compromisos recurrentes», «Provisiones y metas compartidas» y «Otro». La pantalla muestra
  lo que cada uno planea destinar a lo común.
- **«Guardar distribución».** Si cambian algo después, la app pregunta «¿Desde cuándo vale este cambio?»: «Solo este mes» o «Desde este
  mes».
- **Presupuestos por categoría (opcionales):** Plan → «Crear presupuesto (opcional)» → «Categoría», «Límite mensual» `{límite}` →
  «Guardar presupuesto». §4 pide **un presupuesto creado y después desactivado** («Desactivar presupuesto»): se hace con uno que de verdad
  quieran probar, en Yo o en Nosotros.

## Paso 8 · Proyecciones

**Dónde:** Plan → **«Proyecciones»**. Se apoya en lo de los pasos 2 a 7, así que va al final.

- **Yo, cada uno:** **«Declarar los supuestos»** → «Supuestos de la base»: «Grupos de cuentas del punto de partida», «Otros gastos del mes»
  («No los incluyo», «Un importe fijo» o «Un rango»), «Tu parte de lo de Nosotros» y «Horizonte por defecto» → «Guardar supuestos». El
  horizonte se mira con «3 meses» a «60 meses» u «Otro mes».
- **Nosotros, uno de los dos:** los mismos supuestos, solo con lo compartido. El ingreso de cada uno no entra: «El ingreso de cada uno es
  privado y se anota en su Yo.».
- **Escenarios (opcional):** «Escenarios» → «Nuevo escenario» → «Añadir ajuste» → «Guardar escenario». Un escenario es una hipótesis: no
  registra nada.

## Lo que pide §4 y que puede no ocurrir hoy

T092 pide el escenario de pareja de §4: un gasto privado que el otro no ve, gastos compartidos (uno 70/30), una liquidación parcial y otra
completa, la actividad del mes, una meta individual y una compartida, aportes de los dos, un gasto con meta sin doble conteo, y un
presupuesto creado y desactivado, en el móvil y en el escritorio. **Cada uno se hace solo si ocurre de verdad** (P4):

- **Gasto privado:** «+» con «Solo tú». El otro comprueba desde su cuenta que no lo ve.
- **Gasto compartido:** «+» con «Nosotros» → «Reparto»: «50/50», «Porcentaje» (para 70/30, «Porcentaje de {nombre}») o «Importe».
  Si hoy ocurre de verdad un gasto con un reparto como 55/45, revisen con él lo que en V3 se miró sin guardar: que el reparto se guarda
  tal cual y que el siguiente gasto vuelve a 50/50. Si no ocurre, no se fabrica (P4).
- **Gasto con meta:** en Anotar, «Cómo se pagó» → «Con una meta». Una meta personal solo paga gastos de Yo, y una compartida, solo de
  Nosotros.
- **Liquidación:** desde Balance (en el móvil, Inicio en Nosotros → «Ver balance»), cuando de verdad se paguen.

## Al final: V10 parte A, la exportación con los primeros datos reales

Secuencia aprobada (decisión 51.8: «Sí, apruebo ambas»). Ya no se exige la exportación con datos reales antes del primer dato real; se
cierra **después de T092 y antes de autorizar T094**:

1. Completar las demás precondiciones del grupo A.
2. Autorizar T092.
3. Ejecutar P9 (paso 0) antes del primer registro real.
4. Registrar los primeros movimientos reales (los pasos de esta guía).
5. **Cada fundador**, con su cuenta: Mi cuenta → «Privacidad y datos» → «Exportar mis datos» → «JSON» → «Preparar archivo» →
   «Descargar», y lo mismo con «CSV». Comprobar que los dos archivos traen sus registros, con su tipo y su contexto, y **nada privado del
   otro**. Al gestor solo se le pasa «sí» o «no» y el recuento por tipo, nunca el archivo ni su contenido.
6. Con eso, el gestor cierra la fila de V10 parte A en `evidence.md`, **antes de autorizar T094**.

## Tabla para llenar al terminar

El gestor la copia a `evidence.md` sin cifras, títulos ni nombres: solo «hecho», «pendiente» o «no aplica», y quién y en qué dispositivo.

| # | Paso o criterio de §4 | Yo · fundador 1 | Yo · fundador 2 | Nosotros | Móvil o escritorio | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Los 3 movimientos de prueba eliminados y fuera de los totales | | | | | |
| 1 | Pareja activa | | | | | |
| 2 | Cuentas y saldos | | | | | |
| 3 | Ingresos | | | | | |
| 4 | Recurrentes | | | | | |
| 5 | Apartamentos (bien, crédito vinculado, recurrencias) | | | | | |
| 6 | Créditos (y el primer extracto frente a la tabla) | | | | | |
| 6 | Meta individual y meta compartida | | | | | |
| 6 | Aportes de los dos | | | | | |
| 7 | Distribución mensual | | | | | |
| 7 | Presupuesto creado y desactivado | | | | | |
| 8 | Proyecciones | | | | | |
| §4 | Gasto privado invisible para el otro | | | | | |
| §4 | Gastos compartidos, uno 70/30 | | | | | |
| §4 | Gasto con meta sin doble conteo | | | | | |
| §4 | Liquidación parcial y completa | | | | | |
| §4 | Actividad del mes | | | | | |
| V10 A | JSON y CSV con los primeros datos reales, sin nada privado del otro (antes de autorizar T094) | | | | | |

**Lo pendiente** se anota con el motivo («no ha ocurrido») y se pide la decisión, como dice P4. T094 se abre solo después de cumplir T092
(49.5).
