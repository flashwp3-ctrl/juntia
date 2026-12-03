# Contrato de las verificaciones humanas — 005

Quién hace cada verificación humana, cuándo, cómo y qué evidencia deja. Aplica FR-021,
FR-030–FR-034, FR-044, FR-055, FR-060–FR-064, FR-070–FR-072 y FR-080–FR-081, y las
respuestas Q4, Q6, Q9 y Q10. Los pasos (0b, 6, 7) son los del orden de ejecución de
[../plan.md](../plan.md).

> **Enmienda del 29 de noviembre de 2026 (maestro §15.10, decisión 31).** Las
> verificaciones se reparten en tres niveles. Ninguna se elimina ni se marca como
> superada: la trasladada queda con su destino, su condición y su responsable.
>
> | Nivel | Verificaciones | Condición |
> | --- | --- | --- |
> | **A · aceptación técnica privada** | V15 | Antes de declarar MVP-1 (T109) |
> | **Antes del uso con datos reales** | V14 (decisión 31, precisión del 1 dic 2026); V3, V10 parte A, V11 y V12 (decisión 31, precisión del 2 dic 2026); V16, las siete celdas de FR-041, por aplicación del mismo literal (F132-2) | Antes del primer dato real en producción; hoy, precondición de T094 |
> | **B · validación por uso real** | V1, V4, V6, V7 y V8 completas, además de V13 | En el periodo de la 30.6 |
> | **C · gate de apertura al público** | V2, V5 y V9, y Android real | Solo si los fundadores deciden abrir Juntia a terceros |

## Reglas comunes

- **Dónde:** en producción, con las cuentas reales, salvo que la fila diga `juntia-dev`.
  Solo se escriben datos reales legítimos: nada de gastos de prueba en producción.
  **Única excepción vigente (decisión 31, precisiones y ratificación del 1 dic 2026; F131-15):** en V3, un gasto
  exclusivamente ficticio e identificable por fundador, en su propia cuenta, eliminado en
  la misma sesión. Ningún otro dato de prueba se escribe en producción.
  *Histórico, sin objeto:* la excepción de la sesión concentrada de FR-013 (T098; decisión
  30, nota del 27 nov 2026; F118-1), acotada a dos cuentas de prueba en producción, dejó
  de existir el 1 dic 2026, porque la sesión se hace en `juntia-dev`.
- **Cada fila de dispositivo** registra: fecha, rol («fundador 1», «fundador 2», «la
  dueña», «el gestor»), modelo de iPhone, versión de iOS, navegador y su versión, commit
  desplegado (lo enseña el panel de Vercel o la etiqueta), resultado y evidencia.
- **Privacidad de la evidencia: una sola regla**, la de [../plan.md](../plan.md), «PR C ·
  Evidencia y cierre» (F85-6). En corto:
  - **al repositorio** (solo `.md`, `.png` y `.txt` bajo `specs/005-gate-mvp-1/evidence/`)
    entran capturas con datos de prueba (runner o `juntia-dev`) o capturas de producción
    **anonimizadas**, con importes, nombres, comercios, notas, metas y correos tapados de
    forma opaca por quien las hizo, más recuentos, tiempos e identificadores;
  - **se quedan con los fundadores** las imágenes y los clips originales, los nombres
    identificables y las firmas;
  - una captura de producción solo entra cuando el hallazgo no se reproduce con el
    dataset;
  - nunca contraseñas, tokens ni textos de aprobaciones.

  «Captura PNG» en los protocolos de abajo significa siempre una captura que cumple esta
  regla.
- **Un fallo es un fallo:** se registra tal cual y va a B o a los fundadores. Nada se
  marca «verificado» sin salida (`AGENTS.md` 12).
- **Quién es quién:** «los dos» son los dos fundadores; «la dueña» es la fundadora dueña
  del repositorio, de Vercel y de Supabase; «el gestor» es la sesión que coordina, que
  prepara, calcula y registra, pero no sustituye a una persona en lo que esta spec pide a
  una persona.

## Protocolos

### V1 · F02 en iPhone (FR-032, Q4) — nivel B; T070 tras una corrección

> **Nivel B** (precisión de los fundadores del 29–30 nov 2026; decisión 31). Se hace en
> el periodo de la validación por uso real. Antes era del paso 0b. Se separan
> diagnóstico, clasificación y ejecución (F124-2):
>
> - **diagnóstico**, en el periodo: la medición y el juicio de cada fundador;
> - **clasificación**: un fallo crítico activa T096 y el reinicio (25.5); uno no crítico
>   se registra con su dueño;
> - **ejecución**: la corrección no crítica se hace fuera del periodo congelado, en un
>   PR B posterior, y después se repite V1 (T070).

- **Quién:** cada fundador, en su iPhone.
- **Cómo:** grabación de pantalla de iOS. **S1:** en Inicio, 10 cambios Yo ↔ Nosotros,
  alternos, esperando a ver el contenido antes del siguiente. **S5:** desde Metas, 10
  aperturas de meta, alternando dos metas y volviendo atrás entre una y otra.
- **Medida:** fotograma del toque (resaltado del control) → primer fotograma sin ningún
  bloque de esqueleto. Se cuenta en Fotos fotograma a fotograma (60 fps ≈ 16,7 ms).
- **Evidencia:** tabla de 20 tiempos por persona; el gestor calcula la mediana por
  persona y experiencia; un fotograma PNG del toque y otro del contenido por experiencia.
- **Juicio de cada fundador** (F124-1): al terminar sus 20 medidas, cada fundador
  anota si F02 le parece un defecto, aunque la mediana sea menor de 1 s. No hace falta la
  matriz de S1–S5 (V2, nivel C).
- **Decisión que activa:** mediana > 1 s, o un fundador lo juzga defecto → se clasifica
  y se corrige como dice la nota de arriba (research R10).

### V2 · Revisión de S1–S5 (FR-030, FR-031, FR-033, FR-034) — primera pasada en 0b, final en 6

> **Enmienda del 29 nov 2026 (decisión 31.4): nivel C.** La primera pasada y la final se
> hacen en el gate de apertura al público, si los fundadores deciden abrir Juntia; no
> antes de declarar. Quién y cómo no cambian. SC-010 queda «TRASLADADO a C».

- **Quién:** los dos, por separado.
- **Dónde:** el iPhone de cada uno y un escritorio a 1440 px.
- **Matriz:** S1–S5 × {iPhone, 1440} × {con movimiento, con «Reducir movimiento» de
  iOS o del sistema} = 20 filas por persona.
- **En cada fila, los pasos del gate de §6.4:** datos persistidos (los reales), un estado
  negativo (por ejemplo, un saldo en contra o una meta sin aportes), un error de red
  (modo avión un momento, después Reintentar), números largos, carga lenta (la red del
  teléfono basta) y un refresco.
- **Lo que se aprueba aparte** (FR-033): «Tu disponible · aportaste», la paleta propuesta,
  «Gasto, ingreso y liquidación en tinta», las personas con patrón y «Cuenta reutiliza
  los fondos de categoría». Cada una con «apruebo», «no apruebo» o un comentario.
- **Criterios del handoff** (FR-034): la tabla de la spec «Criterios de aceptación
  aplicables» se recorre con datos reales y cada criterio queda con su prueba de CI o su
  nota de revisión.
- **Evidencia:** la tabla S1–S5 en `evidence.md`, con una nota por persona y fila, y una
  captura PNG por experiencia y ancho.

### V3 · Humo de release en producción (FR-021, Q3) — paso 6

> **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026). Se hace antes del primer dato real, cuando Planes y la planeación estén
> en producción; no es condición de T109 y no se da por superada. El protocolo no cambia.
> **SHA y esquema (F132-4):** registra el SHA y el esquema vigentes en ese momento, con Planes y sus migraciones, que no
> son los de `2a99a3e` ni los del candidato de T076. **Salida (F132-3):** su fila en `evidence.md`, «Antes del uso con
> datos reales»; las casillas de la checklist §3 son constancia.

- **Quién:** cada fundador, con su cuenta, su escritorio y su teléfono.
- **Un solo gasto ficticio por fundador** (ratificación de los fundadores del 1 dic 2026, decisión 31; F131-2, F131-19,
  F131-23): exclusivamente ficticio e identificable como prueba, por ejemplo con la nota «PRUEBA V3», en su propia
  cuenta. Se anota, se edita y se elimina **en el escritorio**, con la inspección de red activa, para que FR-013 cubra
  también las escrituras. En el iPhone no se guarda nada.
- **Pasos en el escritorio, con la pestaña de red de Chrome, Edge o Firefox abierta contra producción:**
  1. entrar;
  2. anotar el gasto de prueba;
  3. ver Inicio y Actividad, con el gasto en la lista y en el total: **persiste**;
  4. **editar** el gasto de prueba;
  5. abrir el balance y una meta;
  6. exportar JSON y CSV **antes de eliminar el gasto de prueba**, y comprobar que los dos archivos se descargan y traen
     ese gasto: es la parte de V10 del nivel A (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31).
- **Pasos en el iPhone, sin guardar nada:**
  7. entrar y ver Inicio y Actividad con el gasto de prueba: persiste también entre dispositivos;
  8. abrir el balance (desde Inicio) y una meta;
  9. en Anotar, escribir un importe con el **teclado nativo** (el campo activo y Guardar a la vista) y **girar el
     teléfono** (el importe sigue). Después **cancelar el formulario sin guardar**: no queda ningún borrador ni
     movimiento;
  10. el **gesto de la pila de metas**, solo con lecturas: es el caso de `tests/e2e/goals.e2e.ts` que se salta fuera de
      Chromium. Un scroll vertical empezado sobre la tarjeta del frente mueve la página, y deslizar a la izquierda trae
      la meta siguiente;
  11. salir y volver a entrar.
- **Cierre, en el escritorio y con la red activa:**
  12. **eliminar el gasto de prueba** y comprobar que no deja efectos en saldos, totales ni registros financieros
      activos. La anulación conserva su rastro de auditoría, que es lo esperado;
  13. salir y volver a entrar.
- **Red (FR-013).** En los pasos 1 a 6, 12 y 13, ninguna petición a dominios de terceros: solo el de la app, Supabase y
  Vercel. Se registran el navegador y su versión. Con un Mac, la pestaña de red del inspector puede observar además el
  iPhone. No se presenta como inspección del tráfico nativo del iPhone, y FR-013 no se rebaja (F123-5, F124-9).
- **Limitaciones, para los fundadores** (F131-23). No se dan por cubiertas:
  - el **guardado de un gasto desde el iPhone**, porque en el teléfono no se guarda nada; el guardado se comprueba en
    el escritorio, y el teclado y el giro, sin guardar. **«TRASLADADA (decisión 31) — uso real (nivel B)»** (ratificado por los fundadores el 1 dic 2026, «Sí, al nivel B», a la pregunta «¿Aprueban que el guardado desde el iPhone pase al nivel B (uso real)?»; F131-25):
    se comprueba al empezar el uso real, sin darlo por superado;
  - sin Mac, **el tráfico de red de las operaciones del iPhone** (pasos 7 a 11).
- **Comprobación funcional breve en el iPhone (decisión 31.2; nivel A):** son los pasos 9 y 10, y cubren lo que WebKit
  no ejecuta (FR-070). No sustituyen V4 ni V6, que se hacen completas en el nivel B.
- **Evidencia:** la casilla de V3 en la checklist, con fecha, modelo e iOS, por persona. *Histórico:* hasta el 1 dic
  2026, V3 anotaba un gasto privado real desde el teléfono, y la comprobación del teclado guardaba ese gasto.

### V4 · Teclado nativo y safe areas (FR-044) — 0b y 6

> **Enmienda del 29 nov 2026 (decisión 31.3): nivel B.** Completa, en el periodo de la
> validación por uso real. Su comprobación breve está en V3 (nivel A).

- **Quién:** cada fundador.
- **Pasos:**
  - Anotar con el teclado nativo: el campo activo y Guardar siempre visibles;
  - la barra inferior y la hoja respetan el indicador de inicio;
  - en horizontal, nada queda detrás de la muesca;
  - **girar el teléfono con un monto escrito en Anotar:** el monto sigue (cierra en
    dispositivo el punto de 768 px, research R8).
  - **Ampliación del 2 dic 2026 (006, D8, «Ambas con V4 en B»; maestro, 27.17):** la
    tarjeta del plan en curso de Inicio (comp 12) en un iPhone de pantalla baja (tipo
    SE, 667 px) y con la letra grande del sistema (Dynamic Type): «Anotar gasto» entero
    en la primera pantalla y la tarjeta justo después; con la letra grande, la tarjeta
    crece en alto sin recortar el nombre ni las cifras.
- **Evidencia:** capturas PNG en vertical y horizontal; fila de dispositivo.

### V5 · VoiceOver y contraste (FR-070) — 0b y 6

> **Enmienda del 29 nov 2026 (decisión 31.4): nivel C**, en el gate de apertura al
> público.

- **Quién:** VoiceOver, un fundador; contraste, los dos.
- **VoiceOver:** Anotar completo (monto, categoría, contexto, Guardar, el aviso de
  guardado), Inicio, Balance y una meta: cada control se anuncia con su nombre y su
  estado, y el orden sigue la pantalla.
- **Contraste:** las mismas pantallas en los dos temas, al sol y a la sombra; se anota
  cualquier texto que cueste leer.
- **Evidencia:** notas por pantalla; capturas de lo que falle.

### V6 · Back-swipe frente al cierre de la meta inmersiva (FR-070) — paso 6

> **Enmienda del 29 nov 2026 (decisión 31.3): nivel B**, en el periodo de la validación
> por uso real.

- **Quién:** los dos.
- **Pasos:** abrir una meta y cerrarla con el gesto de volver de iOS, 5 veces. La meta se
  cierra una vez, sin doble animación ni pantalla en blanco, y el foco vuelve a la carta.
- **Evidencia:** nota y dos fotogramas PNG (gesto y resultado).

### V7 · US-12, mediana < 10 s (FR-055) — paso 6 (decisión 30)

> **Enmienda del 29 nov 2026 (decisión 31.3): nivel B**, en el periodo de la validación
> por uso real, con gastos reales del periodo. El umbral no cambia.

- **Quién:** cada fundador.
- **Pasos:** grabación de pantalla durante al menos 10 gastos habituales reales; tiempo
  del toque en Anotar al aviso «Guardado».
- **Evidencia:** tabla de tiempos y mediana por persona; el método escrito.

### V8 · Tema entre dispositivos (FR-072) — paso 6

> **Enmienda del 29 nov 2026 (decisión 31.3): nivel B**, en el periodo de la validación
> por uso real.

- **Quién:** un fundador.
- **Pasos:** elegir el tema oscuro en el iPhone; entrar en el escritorio con la misma
  cuenta: se ve oscuro desde el primer fotograma, sin parpadeo. Y al revés.
- **Evidencia:** nota con los dos dispositivos.

### V9 · CLS en iPhone con el Mac prestado (FR-071, Q6 opción a) — paso 6

> **Enmienda del 29 nov 2026 (decisión 31.4): nivel C.** El Mac se pide para el gate de
> apertura al público; T075, T087 y T088 van allí.

- **Quién:** un fundador con el Mac; el gestor prepara el grabador y ejecuta el
  comparador.
- **Antes:** el grabador probado como «Inspector Bootstrap Script» en Safari de
  escritorio contra `juntia-dev` (research R11).
- **Pasos:** iPhone conectado; Safari del Mac → Desarrollo → el iPhone → la pestaña de
  Juntia; el grabador como «Inspector Bootstrap Script»; 10 cargas por ruta de FR-050;
  tras cada una, `copy(JSON.stringify(window.__clsFrames))` en la consola y pegar en un
  archivo del Mac. Una grabación de Timelines («Layout & Rendering») de una carga de
  Inicio.
- **Evidencia:** la salida del comparador por ruta (`.txt`, sin datos: solo cajas), la
  captura de Timelines y la fila de dispositivo con la versión de Safari del Mac.
- **Si sale distinto de 0:** defecto para B y otra sesión con el Mac.

### V10 · Exportación con datos reales (FR-060) — paso 6

> **Parte A, «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), con V3. La parte completa sigue en el nivel B. Salida de la parte A: la fila de V3 en `evidence.md`, «Antes del uso con datos reales» (F132-3).

> **V10 dividida (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31).** Los fundadores respondieron, literal, «Sí, dividir V10» a la pregunta
> «¿Dividen V10: exportar el gasto ficticio en A y la exportación con datos reales en B?».
>
> - **nivel A, dentro de V3:** cada fundador exporta JSON y CSV en producción **antes de eliminar su gasto ficticio** y comprueba que el archivo se descarga y que trae ese gasto; el bloque G de la sesión de FR-013 en `juntia-dev` acredita **solo** tres cosas: las 4 exportaciones descargadas (JSON y CSV de las dos cuentas de prueba, de 11.316 y 5.217 bytes una y de 10.039 y 4.642 la otra), 0 marcas privadas de la otra cuenta en los 4 archivos y la búsqueda cruzada en Actividad («Nada coincide»). **No comprobó el contenido por tipo.** Ese contenido lo cubren las pruebas automatizadas de exportación (`tests/integration/export.test.ts` y `tests/integration/planning-export.test.ts`; detalle en `evidence.md`, «Exportación»), salvo dos huecos explícitos, las liquidaciones y los retiros, que cubrirá la exportación con datos reales del nivel B (F131-32); no se crea ningún dato adicional.
> - **nivel B:** la exportación completa con los datos reales de cada uno (movimientos, metas, aportes, solicitudes y presupuestos, y nada privado del otro) queda «TRASLADADA (decisión 31) — uso real (nivel B)», se comprueba al empezar el uso real y no se da por superada.
>
> El protocolo de abajo es el del nivel B.

- **Quién:** cada fundador.
- **Pasos:** descargar JSON y CSV desde Mi cuenta → Privacidad; abrir los dos (el CSV en
  Números o Excel); comprobar que están sus movimientos, metas, aportes, solicitudes,
  presupuestos, **liquidaciones y retiros de metas** (los dos huecos de las pruebas, F131-34), y que no hay nada privado del otro (sus gastos de Yo, sus metas
  personales, sus presupuestos personales).
- **Evidencia:** recuentos por tipo y «nada del otro: sí/no», sin pegar el contenido.

### V11 · Recuperación de acceso (FR-063) — paso 6

> **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), con la copia del límite de correos de Auth.
> Salida: su fila en `evidence.md`, «Antes del uso con datos reales» (F132-3).

- **Quién:** cada fundador.
- **Pasos:** «¿Olvidaste tu contraseña?» en producción, el correo de Supabase, el enlace,
  una contraseña nueva y volver a entrar.
- **La dueña copia del panel** de Supabase el límite de envío de correos de Auth vigente,
  y la checklist dice qué hacer si se alcanza (esperar la ventana, o que la dueña
  restablezca la contraseña desde el panel).
- **Evidencia:** fecha y resultado por persona; el límite copiado.

### V12 · Vuelta atrás de un despliegue (FR-064) — paso 6

> **«TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026).
>
> **Despliegues (F132-4).** Se hace después de desplegar Planes y sus migraciones. La dueña y el gestor eligen **dos
> despliegues de producción compatibles con el mismo esquema**, sin migraciones entre los dos, y registran el SHA y el
> esquema de cada uno. **Nunca** se vuelve automáticamente al candidato anterior a Planes (`2a99a3e`), que tiene otro
> esquema. En los pasos, «el anterior» y «el candidato» son esos dos despliegues. Salida: su fila en `evidence.md`,
> «Antes del uso con datos reales» (F132-3).

- **Quién:** la dueña, con el gestor.
- **Pasos:** en Vercel, «Instant Rollback» al despliegue de producción anterior (sin
  migraciones entre los dos); comprobar que sirve; volver a promover el candidato;
  comprobar que sirve. A una hora sin uso.
- **Evidencia:** identificadores de los despliegues y la hora de cada paso.

### V13 · 7 días de uso diario y valoración (FR-080, FR-081, Q10) — paso 7

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30).** V13 es la
> **validación por uso real**, que se conserva pero se aplaza (30.6): el periodo, D4 y la
> valoración se hacen cuando se cumpla esa condición y no condicionan la declaración de
> MVP-1, que es su aceptación técnica (30.5). El periodo empieza cuando Planes,
> Recurrentes y calendario y el Presupuesto integral v1 estén aceptados y en producción
> (30.6, decidida el 26 nov 2026). **Enmienda del 2 dic 2026 (maestro, decisión 32):** el periodo y el uso con datos reales empiezan solo cuando estén aceptados y en producción Planes, Recurrentes y calendario, el Presupuesto integral v1, Créditos y deudas, Cuentas, activos y patrimonio, Flujo y liquidez, y Proyecciones y escenarios; ningún dato real antes. «Antes del periodo» (FR-080) se rige por la 30.7,
> decidida ese mismo día: para la aceptación técnica, la sesión guiada la sustituyen la
> corrida del PR #104 y la evidencia nueva de C-1–C-7, y el escenario humano completo se
> hace aquí, antes del periodo, como precondición para abrirlo (T094). La congelación, los fallos críticos y el reinicio de
> los 7 días siguen la 25.5, no la excepción de C-1–C-7.

- **Quién:** los dos.
- **Antes del periodo:** la sesión guiada del escenario de pareja de §4, en móvil y en
  escritorio, con una meta individual y una compartida, aportes de los dos, un gasto con
  meta sin doble conteo y un presupuesto creado y desactivado (FR-080).
- **El periodo:** 7 días consecutivos de uso real, con al menos un fin de semana y una
  liquidación.
- **Despliegues durante el periodo (D4, opción a; fundadores, 18 nov 2026):** los
  despliegues de producción **se congelan**. Si aparece un fallo crítico, el periodo se
  para, se corrige en un PR B, el candidato nuevo pasa el paso 4 y **los 7 días vuelven
  a empezar** desde el día del nuevo despliegue. El gestor registra en `evidence.md` la
  fecha de inicio de cada periodo y, si lo hubo, el motivo del reinicio.
- **Revisión repetida de FR-013 (maestro, decisión 30, nota del 27 nov 2026; F118-4):**
  la validación exige también su salida. Las búsquedas de T098 se hacen sobre ventanas
  que, entre todas, cubren los 7 días. Cada ventana es compatible con la retención
  efectiva de los registros de Vercel: en Hobby, 1 hora, según https://vercel.com/docs/logs/runtime#limits y https://vercel.com/docs/plans/hobby;
  la suscripción real la comprueba la dueña (F118-6). El límite de 4.000 filas es un
  antecedente: figuraba en la documentación de enero de 2026 y ya no figura en las
  páginas actuales (F118-9). Los límites efectivos de volumen se comprueban antes de
  cada revisión. Cada ventana se revisa con margen antes de que expire; si pudo
  truncarse, no está cubierta. Una revisión
  diaria no basta. Antes de abrir el periodo (T094) se acredita un procedimiento viable
  para cubrir los 7 días completos. Solo se guardan recuentos y resultados. El
  resultado es PASS, FAIL o NO VERIFICADO, como en T098. Si queda alguna ventana sin
  cubrir, el resultado es NO VERIFICADO y se consulta a los fundadores. Una coincidencia es una fuga de privacidad: un fallo crítico que activa T096
  y el reinicio. No bloquea la aceptación técnica.
- **Comprobaciones incorporadas (decisión 31.3 y precisión del 29–30 nov 2026):**
  durante el periodo, V1, V4, V6, V7 y V8 completas, con sus protocolos de arriba. Su resultado se registra con el del periodo.
- **Al final, cada fundador por separado y sin leer la del otro:**
  - una nota en cada eje: uso diario, legibilidad, rapidez y carácter visual;
  - las tres preguntas de §6.7: qué es claro, qué impresiona, qué estorba;
  - la decisión: «apruebo» o «no apruebo».
- **Evidencia:** las dos valoraciones en `evidence.md`, identificadas por rol («fundador
  1», «fundador 2»), sin nombres ni datos de la pareja. Un fallo crítico
  (dinero, privacidad, pérdida de datos o accesibilidad básica) impide aprobar; los
  demás van a la lista de MVP-2 con dueño (FR-083).

### V14 · Copia y restauración real (FR-061, FR-062, Q9) — antes del uso con datos reales (decisión 31, precisión del 1 dic 2026)

> **Precisión del 1 de diciembre de 2026 (maestro, decisión 31).** V14 sale del nivel A.
> Se hace antes de que los fundadores metan datos reales en producción, hoy como
> precondición de T094. Quién y cómo no cambian. Registra el **SHA y el esquema vigentes** cuando vaya
> a empezar el uso real, que no tienen por qué ser los de `2a99a3e` (F131-8). Su salida va
> a `evidence.md`, «Antes del uso con datos reales» (F131-9). No se marca como superada. *Constancia:* el encabezado
> decía «tras el paso 6, antes de declarar (decisión 30.5)».

> **Enmienda del 25 de noviembre de 2026 (decisión 30.5).** V14 es de la aceptación
> técnica: se hace después del paso 6 y antes de declarar, no al final del periodo de
> uso, que queda aplazado. La 24.9 no cambia.

- **Quién:** el fundador que tiene gpg y la copia, en su equipo, con el gestor
  acompañando sin ver la contraseña.
- **Pasos:**
  - `scripts/backup.sh` en modo producción (quickstart de la 002 §4.1), con la
    comprobación de migraciones contra la última `db-prod-*`;
  - `scripts/restore-plain.sh` sobre un PostgreSQL 17 limpio (§4.3);
  - `check-invariants.sql`;
  - el manifiesto de recuentos y huellas, incluidas las seis tablas de P0-3.
- **Evidencia:** el manifiesto y el log de la restauración, sin datos (los scripts ya los
  escriben así).

### V15 · Ensayo del borrado de cuenta (FR-067, Q8; D2, opción a) — tras el PR A

- **Quién:** el gestor, en `juntia-dev`, con el guardia de destino.
- **Cómo:** [account-deletion.md](account-deletion.md).
- **Evidencia:** recuentos antes y después, y la comprobación de Auth.

### V16 · Estados extremos en `juntia-dev` (FR-041) — antes del uso con datos reales (decisión 31, precisión del 2 dic 2026)

> Las siete celdas de la matriz de estados que ningún caso `@sweep` del candidato cubre (T104): datos extremos en Inicio · Nosotros, Balance, Plan, Metas y la meta inmersiva, y textos largos en Inicio · Nosotros y Balance. Pasan
> a «TRASLADADA (decisión 31) — antes del uso real» como aplicación del literal del 2 dic («todas esas comprobaciones»),
> sin darse por superadas. No van dentro de V3, que solo permite un gasto ficticio por fundador en producción (F132-2).

- **Dónde:** en `juntia-dev`, **nunca en producción**, con datos ficticios sembrados: importes en el tope,
  presupuestos y metas con objetivo y gasto en el tope, gastos compartidos y nombres largos de la pareja. En ese
  momento, las migraciones de `juntia-dev` son iguales a las de producción.
- **Quién:** un agente ejecuta; el gestor revisa y registra.
- **Qué build:** el SHA del despliegue que se vaya a usar con datos reales, con Planes y sus migraciones (30.6).
- **Pasos:** sembrar; por cada celda, abrir la pantalla a 390 y 1440 px, en claro y en oscuro, y comprobarla con los
  criterios del barrido (FR-040): sin scroll horizontal ni fallos de geometría, con las cifras enteras; capturar.
- **Evidencia:** capturas PNG por celda, ancho y tema (datos de prueba de `juntia-dev`, según la regla común), el SHA
  y la lista de migraciones de `juntia-dev`, en la fila V16 de `evidence.md`, «Antes del uso con datos reales».
- **Cierre:** cada celda en PASS o con su fallo registrado tal cual. Es precondición de T094 (T104a).
- **Gravedad de un fallo:** Un **fallo crítico** —«un defecto de dinero, privacidad, pérdida de datos o accesibilidad básica» (spec, Q10; maestro §12.4)— **impide empezar el uso real**: T094 no se cumple hasta que se corrija y V16 se repita en esa celda. Los **no críticos** se clasifican con las reglas existentes (defecto o funcionalidad nueva, como en T011) y se registran en la lista de MVP-2 (T101), que los recibe «cuando ocurra» (F132-7).
