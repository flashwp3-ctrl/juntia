# Comps de diseño · 006 Planes

**Estado: aprobados** el 25 de noviembre de 2026 por los dos fundadores
(Alejandro: «aprobamos», en nombre de los dos; maestro §15.10, decisión 27.5).
Los tres ajustes obligatorios están hechos y la decisión visual sobre Yo está
tomada. Salen del prompt de `design-prompt.md` y no deciden el alcance, que está
en `spec.md`: si un comp y la spec no coinciden, manda la spec. La aprobación
visual **no verifica** las `[V]` de abajo, que pasan a la implementación.

> **Portadas aplazadas (30 nov 2026; spec, «Session 2026-11-30 · P-1 y
> sonda»).** Los fundadores sacaron las fotos de portada de esta spec. Mientras no
> vuelvan, al implementar los comps:
> - **06·7, «Foto de portada»,** queda **trasladado** entero, con su texto «hasta
>   15 MB» y su nota sobre la exportación;
> - en **06·1, 06·3 y 06·9**, tarjetas y héroe usan siempre el **fallback**
>   aprobado (tinte, inicial en serif e ícono Phosphor, como `GoalCard` `[A]`), en
>   la misma composición. A 1440, el fallback ocupa el sitio de la foto;
> - en **06·2**, el campo «foto opcional» no se muestra;
> - en **06·8**, la confirmación de eliminar no dice «La foto se borra», y la de
>   cerrar no menciona la foto;
> - las dos `[V]` de abajo se trasladan con las portadas.
>
> `design-prompt.md` es el encargo histórico y no se modifica. Ver
> `contracts/ui.md`.

## Dónde están

Están en el proyecto de Claude Design `caabf357-a0df-4048-886f-8c46c8979c5a`
(«Juntia: Responsive design y design system»), repartidos en dos archivos:

| Archivo | Pantallas |
| --- | --- |
| «Juntia DS v1 - 10a Planes 06-1-06-4» | 06·1 Lista e histórico · 06·2 Crear y editar · 06·3 Detalle (con 06·3h, «Quién pagó» con meta) · 06·4 Añadir gastos |
| «10b Planes 06-5-06-9» | 06·5 Selector en Anotar · 06·6 Vacíos y límites · 06·7 Foto de portada · 06·8 Confirmaciones · 06·9 Plan cerrado |

Los comps viven en Claude Design y no se copian al repositorio. Las cifras de
los comps son hipotéticas, como las de la spec, y pueden no coincidir con las de
sus escenarios: por ejemplo, el regalo de 06·3h es de $420.000 y el del
escenario 6 de US-2, de $400.000. Las pruebas usan las de la spec.

## Ajustes obligatorios: hechos

Los hicieron los fundadores en Claude Design antes de aprobar:

1. ~~**06·7, texto de la foto:** decía «hasta 10 MB».~~ **Hecho:** dice «hasta
   15 MB», el límite de origen de Q17 y ADR-014 §3.
2. ~~**06·8, confirmación de eliminar:** solo tenía «Los 12 gastos».~~ **Hecho:**
   tiene las dos variantes, 13 gastos para quien tiene un privado en el plan y 12
   para la otra persona (Q14; US-3, escenario 4).
3. ~~**06·3, «Quién pagó» con un gasto pagado con una meta (Q24, decisión 27.4;
   F95-4).**~~ **Hecho en 06·3h**, a 390 y a 1440, en claro y en oscuro, con el
   enlace «Ver el balance de la pareja»:
   - **Caso completo:** el regalo de $420.000, pagado por completo con la meta.
   - **Caso parcial:** «Hotel en Guatapé», de $400.000. La meta cubre $150.000 y
     Sara pagó $250.000; a cada uno le corresponden $125.000, y la diferencia
     informativa dice «Sara pagó $125.000 más que su parte».

**Copy:** «puso» se unificó a «pagó» en todas las pantallas. «Debe» no aparece en
ninguna pantalla, solo en las notas de diseño (Q10; GLOSSARY §9).

## Decisión visual sobre Yo: tomada

~~**¿En Yo, la tarjeta de un plan de la pareja muestra su total compartido?**
(06·1, `[P]`).~~ **Sí** (fundadores, 25 de noviembre de 2026; decisión 27.5). La
tarjeta muestra el **total compartido**, el mismo que ven los dos. Nunca suma los
privados de quien mira, que siguen aparte en el detalle, en la línea «Tus gastos
privados en este plan» (Q6 y Q9). Tampoco se suma con los planes personales: en
Yo las dos listas van aparte, sin un total común (decisión 22.11).

## Verificaciones `[V]` abiertas para la implementación

No se dan por hechas, y la aprobación de los comps no las cierra. **Las dos se
trasladan con las portadas** (30 nov 2026); no forman parte de la implementación
de esta spec:

- **Contraste del scrim con la foto clara de la boda** (06·7, foto vertical en
  tonos claros): hay que medir que el texto sobre la portada cumple el contraste
  en claro y en oscuro (BRAND §5; ADR-014).
- **Licencia de las fotos de muestra:** vienen de Unsplash y solo sirven para los
  comps. No se publican ni entran al repositorio sin revisar la licencia.

## Comp 12 · Planes en Inicio (006-T067): aprobado el 2 de diciembre de 2026

**Archivo:** «Juntia DS v1 - 12 Planes en Inicio», en el mismo proyecto de Claude
Design. Frames: 12·1 Yo personal · 12·2 Nosotros · 12·3 Yo con un plan de la
pareja · 12·4 Sin plan · 12·5 Casos límite · 12·6 Desempate, todos en claro y en
oscuro. Sale del prompt de T067; manda la spec (FR-040a, D1(b), D3).

**Aprobación y decisiones** (literales transmitidos por el gestor; spec,
«Session 2026-12-02»):

- **Inicio en Yo.** Pregunta: si en Yo también son elegibles los planes de la
  pareja. Respuesta: «(a) Sí, también de la pareja (Recomendado)». En Nosotros solo
  cuentan los de la pareja; en Anotar · Yo, solo los personales (eso no cambia).
- **El comp.** Alejandro, sobre el comp con sus notas: «lo veo bien». Con eso se
  aprueban las `[P]` de abajo, incluida la variante de pantallas bajas.
- **La línea de saldo de Nosotros.** El comp la cambió por «Saldo entre los dos
  $429.900», porque el prompt prohibía «le debe»; esa prohibición era solo para la
  tarjeta. Pregunta: «¿Qué hacemos con esa línea?». Respuesta: «Queda como hoy
  (Recomendado)».

**Qué se adopta: solo la tarjeta.** No se adoptan:
- el cambio de la línea de saldo de Nosotros;
- el del módulo de Balance a 1440;
- el ajuste de «Monto y categoría» en «Anotar gasto» que menciona el comp, que está
  fuera del alcance.

### Lo que propone el comp (`[P]`, aprobadas)

- **Sitio a 390.**
  - Yo: cabecera → héroe → línea de lo apartado → **tarjeta** → «Anotar gasto» →
    En qué se fue → Recientes.
  - Nosotros: héroe → apartado → línea de saldo → **tarjeta** → «Anotar gasto» →
    metas.
  - Va debajo del héroe, nunca encima.
- **Pantallas bajas.** Con menos de **810 px** de alto útil, la tarjeta va justo
  **después** de «Anotar gasto», con el mismo tamaño. El comp pedía 740 px.
  - **Lote de UX de diciembre (PR #165):** con «Ver todos los planes» debajo de la
    tarjeta (aprobado el 9 dic 2026), el umbral sube a 810 px. Lo aprobó Alejandro
    el 9 dic 2026 («810 px (Recomendado)»). Medición y motivo en `evidence.md` §6.
- **Medidas a 390 × 844.**
  - Márgenes de 14 px a los lados y 12 px arriba y abajo.
  - Yo: tarjeta de 360 a 506 px y «Anotar gasto» de 518 a 613 px.
  - Nosotros: tarjeta de 329 a 475 px y «Anotar gasto» de 487 a 582 px.
  - Sin tarjeta, «Anotar gasto» sube 158 px (con presupuesto) o 116 px (sin él), y
    nada más se mueve.
- **Sitio a 1440.** En la fila del héroe, en las columnas 8–12 de la rejilla de 12
  (el carril de 5/12 de las filas de abajo), alineada abajo con la cifra del mes.
  No crea columnas; sin plan, el carril queda vacío, como hoy.
- **Orden de tabulación.** Con «Ver todos los planes» desde el PR #165, que va
  después de la tarjeta.
  - 390: selector Yo/Nosotros → (Ver balance) → tarjeta → «Ver todos los planes» →
    «Anotar gasto» → resto.
  - 390 con menos de 810 px de alto (740 en el comp): selector Yo/Nosotros → (Ver
    balance) → «Anotar gasto» → tarjeta → «Ver todos los planes» → resto.
  - El orden de foco sigue siempre al orden visual: en las dos variantes de 390, lo
    que se ve antes se enfoca antes. No cambia el diseño.
  - 1440: barra lateral (con «Anotar gasto») → tarjeta → «Ver todos los planes» →
    Metas y Balance (Nosotros) o En qué se fue y Recientes (Yo).
  - La tarjeta es un solo enlace. «Ver todos los planes» va fuera de ella.
- **Forma horizontal compacta,** no la tarjeta de 06·1.
  - Alto: 146 px con presupuesto y 104 sin él; a 1440, 158 y 116.
  - Conserva lo de 06·1: nombre en serif, fechas en mono, «Gastaron» o «Gastaste»
    con el total, la barra, «Quedan» y «de $X».
- **Fallback.**
  - Una franja de 72 px (104 a 1440) con el tinte del tipo, la inicial en serif
    recortada y el ícono Phosphor.
  - Es decorativa, sin texto encima.
- **Etiqueta.**
  - «En curso» antes de las fechas, en la misma línea mono.
  - En Yo, junto al nombre, el ícono de una persona (personal) o de dos (de la
    pareja), con el texto oculto «Plan personal» o «Plan de la pareja».
  - En Nosotros, sin ícono.
- **Nombre** en una línea con puntos suspensivos; completo en VoiceOver y en el
  detalle.
- **Microinteracción.**
  - Al presionar, escala .98 en 80 ms.
  - Al soltar, la franja de tinte (`plan-photo-{id}`) crece hasta el héroe del
    detalle, como desde la lista en 06·3.
  - Con movimiento reducido, solo un fundido de 120 ms.
  - **Decisión D4 (2 dic 2026, «Hacerla ya aquí»):** esa continuidad no existía
    desde la lista (no entró en el PR B). Se hace en el PR de T068 desde la tarjeta
    de Inicio **y** desde la de la lista (06·1), con `spring.card`; volver la
    devuelve a su sitio. Mientras las portadas sigan aplazadas, la franja de tinte
    hace de foto.
  - **Decisión D6 (2 dic 2026, «A: reorganizar la ruta (Recomendado)»):** para que
    funcione desde Inicio, la lista de movimientos y su esqueleto pasan al grupo
    `actividad/(movimientos)/`, sin cambiar las URL; el detalle del plan espera al
    servidor, como `/metas/[id]`. **Ampliada** el mismo día («Sí, ampliar D6
    (Recomendado)»): Inicio y su esqueleto pasan también a `(app)/(inicio)/`.
  - **Decisión D7 (2 dic 2026, «Aceptarlo (Recomendado)»):** con el «atrás» del
    navegador o con el gesto, la vuelta no anima. Es una **limitación aceptada**, no
    una `[V]`: «volver la devuelve a su sitio» se cumple con el «Volver» de la app.
  - **Decisión D9 (2 dic 2026, «Atrás instantáneo (Recomendado)»):** desde la
    tarjeta de Inicio, «Volver» es el atrás del historial: Inicio vuelve al instante,
    con el mismo scroll y sin esqueleto, pero **sin animación**, como D7. Es una
    limitación aceptada, no una `[V]`. Sin origen recordado, `?desde=inicio`
    validado lleva a Inicio y, si no, a la lista. Desde la lista, «Volver» anima (D4).
- **Inicio sin movimientos del mes** (no lo cubre el comp). **Decisión D5 (2 dic
  2026, «Sí, antes del vacío (Recomendado)»):** con un plan en curso, la tarjeta va
  en un solo sitio, antes del estado vacío, en Yo y en Nosotros.
- **Carga.**
  - Se pinta en el mismo lote que el héroe del mes.
  - Si hay un esqueleto, reserva el alto exacto.
  - Si la lectura llega tarde sin caché, la tarjeta no aparece en esa visita: nunca
    empuja «Anotar gasto».
- **Texto al 200 %.** La tarjeta crece en alto; el nombre pasa a dos líneas y la
  cifra baja.

### Verificaciones `[V]` abiertas para la implementación (T068)

> **Estado al cierre (T079, 3 dic 2026; F138-1):** T068 se implementó en el PR #137
> (merge `1122895`). Las `[V]` (I) de esta lista quedaron cerradas con datos de prueba,
> con la evidencia y su fuente en [evidence.md](evidence.md), §4. Siguen pendientes las
> (D), en los niveles B y C, y la (U). El texto de abajo se conserva como se escribió
> antes de implementar.

Son verificaciones pendientes, no decisiones (CLAUDE.md §8). La aprobación del comp
no las cierra. Cada una lleva su clase:

- **(I) Implementación:** se cierra con evidencia de T068 (pruebas o capturas sobre
  `juntia-dev`, con datos de prueba).
- **(D) Dispositivo físico:** necesita un teléfono real; va con las excepciones
  vigentes del maestro (§15.1): las de iPhone, al nivel B; VoiceOver, con V5, y
  Android real, al nivel C. **Decisión D8 (2 dic 2026, «Ambas con V4 en B»):** la
  pantalla baja y la letra grande del sistema en iPhone real se suman a V4 en el
  nivel B (005, `contracts/human-verifications.md`).
- **(U) Observación de uso:** se anota durante el uso real del nivel B; no obliga a
  cambiar el diseño.

| `[V]` | Qué se verifica | Clase y cómo se cierra |
| --- | --- | --- |
| Pantallas bajas | En un iPhone SE (667 px), con la tarjeta antes, «Anotar gasto» no cabe; con la variante de menos de 740 px va después (810 px desde el PR #165, `evidence.md` §6) | **(I)** con un viewport de 390×667 (prueba de axe y capturas de T068), y **(D)** en un iPhone de pantalla baja (tipo SE) con la letra grande del sistema (Dynamic Type), con V4 en el nivel B (D8, ampliación de V4) |
| Una sola función | Inicio usa `pickSuggestedOuting` con la elegibilidad por contexto (Yo: personales y de la pareja; Anotar · Yo: solo personales): un parámetro, nunca dos lógicas de fecha | **(I)** con las pruebas de unidad de D-10 y D-10b, y con D-10c para los dos ([contracts/dataset.md](contracts/dataset.md)) |
| Total compartido, con datos de prueba | Sara, con $150.000 privados en Cartagena, ve en Yo «Gastaron $2.400.000», igual que Tomás: el total sale del mismo cálculo compartido, no de una suma en el cliente | **(I)** con datos de prueba en `juntia-dev` (D-10b y D-10c, con la respuesta del servidor de cada uno sin datos privados del otro), **nunca con datos reales en producción** antes de la condición de la decisión 32 |
| Cambio de día | A medianoche en Bogotá, con la app abierta, la tarjeta aparece o se va al volver a Inicio, no en vivo | **(I)** con las pruebas de medianoche de D-10; la tarjeta se calcula en el servidor en cada visita a Inicio |
| Lectores de pantalla | Lectura completa: el ícono de contexto se lee una vez y la barra no se lee dos veces | **(I)** el nombre accesible del enlace, en pruebas de componentes y de axe; **(D)** VoiceOver real con V5 y TalkBack con Android real, en el nivel C |
| Contraste no textual | El ícono sobre el tinte, 3:1 como mínimo, en los cuatro tipos y los dos temas (en especial Piedra en oscuro) | **(I)** midiendo los colores de los tokens en T068 |
| Continuidad `plan-photo-{id}` | De la franja de 72 × 146 al héroe de 390 × 360, sin salto en el recorte de la inicial | **(I)** en T068 (D4), con una prueba de la transición desde Inicio (con la ruta de D6) y desde la lista, también con movimiento reducido. El «atrás» del navegador no anima: es una limitación aceptada (D7), no una `[V]` |
| Dos planes en curso | Si las parejas esperan ver los dos. Hoy solo hay una tarjeta, y el otro plan vive en Actividad › Planes | **(U)** en el nivel B. **No obliga a una segunda tarjeta** |
