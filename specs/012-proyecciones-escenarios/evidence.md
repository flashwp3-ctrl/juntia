# Evidencia · 012 Proyecciones y escenarios

Evidencia de la spec 012. **Cerrada: aceptada con salvedades el 15 de diciembre de 2026** (decisión 48). El cierre está en las secciones 6 a 10; las secciones 1 a 5 son el registro de los PR.

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#197):** dominio, migraciones, adaptador y pruebas (T001 a T018).
  - GPT dio **NO GO** sobre `38bcbfa` (run 49306629082): F197-01 (la lectura expandía siempre 60 meses) y F197-02 (un ajuste podía apuntar a algo que ya no era elegible).
  - **NO GO** acotado sobre `03b42a1` (run 49327873158): F197-02a (la última instancia de hoy sin resolver se rechazaba).
  - **GO definitivo sobre `daeb7e1`** (run 49385214719, `gate-completo` en verde). Con esto se cierra T017.
  - La pre-revisión del gestor no encontró F197-01 ni F197-02.
  - Lo fusionaron los fundadores en `77bb4eb` el 14 de diciembre de 2026.
- **PR B (#198):** la interfaz (T019 a T034). GPT dio el **GO definitivo sobre `34e1f74`** (F198-01 y F198-02 cerrados; secciones 4 y 5). Gate: run 49467984123. Lo fusionaron los fundadores en `e94adc3` el 15 de diciembre de 2026.
- **Documentación, Clarify y ADR-025:** #192, fusionado el 14 de diciembre de 2026 (decisión 43). **Comps:** #196, fusionado el 14 de diciembre de 2026 (decisión 46).
- **Verificación con agentes y sus correcciones:** #200, que sustituye T035 (decisión 48; sección 8). GPT dio primero un NO GO acotado a F200-01 y F200-02 (dos explicaciones financieras de M4 y M6) y después el **GO definitivo sobre `c0ca80c`** (run 49590848988), con los dos cerrados y sin hallazgos nuevos. Los fundadores lo fusionaron en `86ff758`; despliegue de Vercel verificado.

## 2. Producción (T018)

Las migraciones se aplicaron en producción el **14 de diciembre de 2026**, antes del merge.

1. **Antes de escribir, solo lectura:**
   - producción tenía 7 movimientos de prueba (el último, del 21 de noviembre de 2026), 2 usuarios y 2 grupos;
   - había 0 créditos, 0 bienes, 0 metas y 0 recurrencias;
   - ninguna tabla de la 012 existía;
   - el dry-run listó exactamente `20261214120000_projections_tables.sql` y `20261214120100_projections_functions.sql`.
2. **Copia previa (32.4): no se hizo.** Producción no tiene datos reales. GPT la había pedido y el gestor la intentó; la ventana de la frase de cifrado se canceló, no se publicó ningún archivo, y el fundador decidió con estas palabras: «para q estamos copiando prod si solo hay datos de prueba haz la migracion sin copia de resplado».
3. **`db push --yes`:** aplicó las dos migraciones.
4. **Verificación:**
   - las 4 tablas, con RLS activada en las 4;
   - 13 políticas y 55 restricciones;
   - las 4 escrituras privadas son `security definer` de `juntia_writer`, las públicas son `security invoker`, y ninguna es ejecutable por `anon`;
   - los movimientos siguen en 7 y los eventos de auditoría en 15;
   - `migration list` coincide entre local y remoto, hasta `20261214120100`;
   - etiqueta `db-prod-2026-12-14-proyecciones`, sobre `daeb7e1`.
5. **`closure.sql` en solo lectura, tras el merge:** corrió dentro de una transacción con `rollback`, con los 2 usuarios. Las cuatro tablas de la 012 cuentan 0; lo demás coincide: 7 movimientos, 2 grupos, 2 perfiles, 15 eventos de auditoría, 0 metas, 0 créditos y 0 bienes.

## 3. Lo que sigue abierto

- **La copia de producción nunca se ha completado.** En Windows, `scripts/backup.sh` falla porque `psql` termina las líneas con retorno de carro. Con el primer dato real la copia es obligatoria (32.4): antes hay que corregirlo y probar una restauración.
  - *Resuelto el 15 de diciembre de 2026:* el #199 lo corrigió, y la copia y la restauración real se hicieron ese día (005-T079 y T097; decisión 47).
- **`a11y-session` intermitente** de causa no determinada (run 49303927013, `tests/a11y/home-plan.a11y.ts`).
- **Sin prueba dirigida** de la cifra de intereses de toda la vida; el límite de 20 s a 60 meses no se midió.
- **Sin verificar:** un crédito cuyo plazo terminó sin registro de pago seguiría `active` y contaría como elegible.

## 4. PR B: revisión visual y de consumo (14 de diciembre de 2026)

- **Visual:** pantallas renderizadas en local a 390 y 1440 px, claro y oscuro, con los mundos ficticios de las pruebas, en una página temporal que no se confirmó (sin base de datos: no se ejercitaron la lectura, las escrituras ni la sesión). Se compararon por muestreo con 12·1a, 12·1c, 12·1g, 12·2c, 12·2h y 12·3a. Se corrigieron: la escala de la gráfica (las series salían planas), los marcadores y el año en horizontes largos, el mes a mes a 390, el estado vacío, «Otro mes» elegido, los compromisos del mes en Nosotros, la jerarquía de la cifra principal y el selector de tipo agrupado.
- **Diferencias que quedan frente a los comps:** «Editar» y «Quitar» en lugar del menú «…»; el horizonte del editor es una lista; «3 meses» y no «3 m»; los supuestos en lista de dos columnas y no con íconos; la comparación va bajo la lista y no en una pantalla propia; «Lo que entra y sale» muestra el mes en curso y no el mes típico.
- **Sin ver:** el tope de 10 escenarios, el conflicto de edición, los ajustes sin efecto o vencidos, el texto al 200 % y los anchos intermedios.
- **Consumo:** una prueba con la acción simulada cuenta las lecturas: cero al cambiar ajustes, una al pedir un horizonte mayor. Sin mediciones contra Supabase alojado.

## 5. PR B: pre-revisión adversarial y capturas finales (14 de diciembre de 2026)

**Hallazgos corregidos antes del gate:**

| Hallazgo | Origen | Corrección y prueba |
| --- | --- | --- |
| F198-01 (Alto): un escenario con horizonte menor o igual que el de la base se abría como nuevo, y guardar creaba otro | GPT, preventiva | El cargador selecciona siempre el escenario abierto, con una sola lectura que la base recorta a su horizonte. `load.test.tsx` (falla con el cargador anterior) y dos casos en pgTAP 21 |
| La gráfica salía plana: la escala dividía de más | Revisión visual | Escala corregida, con pasos redondos. Prueba de geometría |
| Con cientos de millones las etiquetas del eje salían cortadas | Capturas finales a 60 meses | El margen izquierdo sigue a la etiqueta más larga. Prueba |
| La vista previa releía la base por cada cambio | GPT, preventiva | Cálculo en memoria (plan R12). Pruebas que cuentan las llamadas |
| Borrar un escenario revalidaba la página borrada y perdía la confirmación; también al comprobar el estado | Pre-revisión | Sin revalidar; ir a la lista y refrescar. Prueba del flujo |
| Todos los «Editar» y «Quitar» se anunciaban igual | Pre-revisión | El nombre del ajuste va en texto solo para lectores de pantalla |

**Capturas:** [evidence/pr-b/](evidence/pr-b/), nombradas `estado-ancho-tema.png`, a 390 y 1440 px, claro y oscuro: base (4 y 60 meses), sin datos, Nosotros (vacío y «Planos»), sin escenarios, lista con comparación, editor y «Añadir ajuste». Datos ficticios, sin base de datos; se rehicieron sobre el código final del PR. La barra inferior que aparece a media página en las de 390 es la fija de navegación dentro de una captura de página completa.

**Las diferencias visuales de la sección 4 quedaron aceptadas** en la revisión preventiva de GPT; las cifras de «Lo que entra y sale» nombran su mes, con prueba.

### Primer gate completo (`324b0de3`, run 49436728334) y correcciones

`app`, `db-sql` (con los dos casos nuevos de pgTAP 21), `db-integration` y `restore-drill` en verde. `e2e` y `a11y-session` fallaron al **preparar los datos**: las dos semillas de Proyecciones creaban un ingreso recurrente con categoría y sin `income_type` ni `certainty` (`JT407`). Ninguna pantalla llegó a abrirse.

Antes de repetirlo se corrió en local axe, el barrido de anchos y el texto al 200 % sobre la página temporal (sin base de datos), y salió lo que el siguiente gate habría encontrado:

| Hallazgo | Corrección |
| --- | --- |
| axe serio `definition-list` en «Al final del horizonte» a 390 | El concepto es un párrafo y la lista lleva solo sus pares |
| axe serio `label-content-name-mismatch` en el enlace de cada escenario | El nombre incluye todo lo que se ve. Prueba |
| Desplazamiento horizontal con texto al 200 %: cifras principales, título, «Editar» y «Quitar», mes a mes de la comparación, avisos y la marca | Columnas que pueden encoger, filas que saltan de línea y palabras que parten |

Queda un aviso **moderado** de axe (`landmark-unique`), que no bloquea: al comparar dos escenarios hay dos secciones «Avisos de la proyección». Las 36 capturas se rehicieron después de estos cambios.

### F198-02 (revisión de GPT sobre `5314e7af`)

El editor recalculaba con la instantánea ampliada, pero los selectores, los nombres y la validación seguían con el catálogo de la primera lectura: una recurrencia que empieza después del horizonte inicial entraba en el cálculo y no se podía elegir. Ahora el catálogo del editor sale de la instantánea vigente (`referencesOf`), sin lecturas nuevas. Prueba dirigida en `projections.test.tsx` (3 meses, recurrencia en el sexto, ampliar a 12, elegir, ajustar, calcular y guardar con una sola lectura); falla con el código anterior.

Límite que queda: si un ajuste ya guardado señala una recurrencia que empieza después del horizonte **guardado** del escenario, al abrirlo se muestra con el nombre genérico y no se puede editar (sí quitar o guardar tal cual) hasta ampliar el horizonte, porque la lectura no trae instancias más allá.

## 6. Despliegue y presupuestos

- **Vercel:** el commit `e94adc3` de `main` reporta «Deployment has completed» (15 de diciembre de 2026). No se hizo una comprobación con sesión en producción: sin sesión, la ruta solo redirige a `/entrar`.
- **Gate completo del PR B** (run 49467984123): `e2e` con 57 casos, con el de Proyecciones en `budgets.e2e.ts` (T032), y `a11y-session` con 211, con la ruta de Proyecciones a 390 (T031). El slice no añade ninguna spec E2E.

## 7. Verificaciones y criterios

| Qué | Dónde se comprobó | Estado |
| --- | --- | --- |
| SC-001 (E1 a E10 y variantes, al peso) | Pruebas de dominio, en el gate; checkpoint T004 con GO de GPT | hecho |
| SC-002 (0 diferencias fuera de la ruta al usar Proyecciones; FR-090) | Integración (T013), en el gate | hecho |
| SC-003 (privacidad; E9 byte a byte) | pgTAP 21b e integración (T006, T013), en el gate | hecho |
| SC-004 (sin cifras fuera de la ruta, sin puntos medios, sin doble fuente de cuota) | Dominio, integración (T013) y la ruta (T020), en el gate | hecho |
| SC-005 (sin términos prohibidos ni recomendaciones) | Prueba de copy (T030), en el gate | hecho |
| SC-006 (responder tres preguntas sin ayuda, en menos de 3 min a 390) | T035, sustituida (decisión 48; sección 8) | **sustituida**; el tiempo, sin medir |
| SC-007 (simulación y no predicción, supuestos, banda, «abonar o invertir» sin ganador) | T035, sustituida (decisión 48; sección 8) | **sustituida** |
| SC-008 (un escenario reabierto se recalcula; 0 resultados guardados) | Integración (T012), en el gate | hecho |
| SC-009 (axe en los dos temas, sin scroll horizontal de 360 a 1440, alerta de p95) | axe con sesión a 390 en el gate; texto al 200 % y barrido de anchos en local, sobre la página temporal (sección 5); alerta de p95 configurada (T033) | axe con sesión a 1440 **pendiente** |
| V6 · VoiceOver en iPhone con Safari sobre US1 a US3 | T035, sustituida por un sustituto (decisión 48; sección 8) | **sin verificar con VoiceOver real** |

## 8. T035 · sustituida por la verificación con agentes (decisión 48)

Los fundadores pidieron el 15 de diciembre de 2026 recrear con agentes «la parte q nos toca» y dejar su prueba para el uso real (texto literal en el maestro, decisión 48). La verificación y sus correcciones están en el PR #200. Todas las cifras fueron ficticias, de un arnés local que monta los componentes reales sin base de datos; las escrituras se simularon, y el servidor lo cubren las pruebas de CI de las secciones 1 y 6.

- **SC-006:** dos agentes «usuario nuevo» a 390 px, uno en claro y otro en oscuro, que no vieron código ni spec. Las tres respuestas, correctas en los dos. **Pasa con observaciones.** El tiempo no se midió: el reloj de los agentes incluye la compilación y las esperas de la herramienta.
- **SC-007:** dos agentes, a 390 en claro y a 1440 en oscuro. Cuatro de cuatro en los dos; ninguno encontró la tasa supuesta de la inversión junto a la comparación (M6). **Pasa con observaciones.**
- **VoiceOver (sustituto):** axe en las vistas de la ruta a 390 y 1440, en los dos temas; el árbol de accesibilidad; un recorrido solo con teclado; y un agente «lector de pantalla» sobre US1 a US3. **Pasa con observaciones.** No equivale a VoiceOver real en un iPhone.
- **Corregido en el #200, para la 012:** el nombre de «Comparación» no coincidía con lo que se ve (D5, WCAG 2.5.3); una clase errónea en el texto de ayuda del gráfico a 390 (D6); el foco caía en `<body>` al cerrar «Añadir un ajuste» (D7); la tarjeta de metas dice el mes de su cifra y que los aportes siguen hasta darla por lograda, sin cambiar el motor (M5); la tasa supuesta y los supuestos junto a «abonar o invertir», sin ganador (M6); la comparación a 390 con 60 meses va año a año, con «Ver los 60 meses» (M7); y parte de B6, B7 y B9.
- **No hecho:** la vista previa en vivo dentro de la hoja de ajuste (B9).

**Cómo se registra** (aceptación de GPT sobre el #200, literal): «Registrar como sustituidas por decisión de los fundadores, no como verificaciones humanas ejecutadas. Mantener VoiceOver real y tiempos humanos como salvedades para el uso cotidiano». Quedan como salvedad, para el feedback del uso real: VoiceOver real en iPhone con Safari y el tiempo de SC-006.

## 9. Lo que sigue abierto (salvedades)

- **De T035 (decisión 48.3):** VoiceOver real en iPhone con Safari, y el tiempo humano de SC-006.
- **Defectos menores pendientes del #200 (decisión 48.5)**, sin darse por resueltos: los nombres de las metas en «Pagado con meta» de la 008 (piden servidor y SQL); la palabra «gasto» visible en el calendario de la 007; el foco tras guardar y navegar fuera de la distribución y del alta de crédito (M10); los objetivos menores de 44 px (B8) y los campos de fecha nativos (B12); y los bajos no hechos: «Lo que tienen» de la 010, el título «Confirmar» de la 007, «Suele pagar …» en el panel de escritorio de la 007, la vista previa en vivo de la hoja de ajuste de la 012, «Completa este dato.» repetido en `Input` y el foco al desplegar las cuotas de la 009.
- **axe con sesión a 1440** (lleva `@sweep`, fuera del gate): barrido manual, sin hacer.
- **Revalidación con datos reales** (32.3): la fila de E en `specs/005-gate-mvp-1/evidence.md` sigue pendiente.
- **Copia previa:** con el primer dato real es obligatoria antes de cada migración de producción (32.4).
- **De la sección 3:** el `a11y-session` intermitente, sin causa determinada; sin prueba dirigida de los intereses de toda la vida, y el límite de 20 s a 60 meses sin medir; sin verificar, el crédito cuyo plazo terminó sin registro de pago.
- **De las secciones 4 y 5:** el aviso moderado `landmark-unique` al comparar dos escenarios; un ajuste guardado que señala una recurrencia posterior al horizonte guardado no se puede editar hasta ampliarlo; y, en pantalla, sin ver por una persona: el tope de 10 escenarios, el conflicto de edición, los ajustes sin efecto y los anchos intermedios.
- **`a11y-session`** tardó 572 s de los 660 s del presupuesto en el gate del #200 (run 49585274573): no bloquea, pero el margen se achica, y **el presupuesto no se sube automáticamente** (`docs/TESTING.md`, tabla de presupuestos).
- **Fuera de la 012, para no perderlo:** T117, T118 y T120 de la 007; T050 de la 007; `update_credit`; la medición D-8 de la 011; el caso de `keepsUnknown` en Patrimonio; y lo demás que el #200 deja fuera de la 012 (arriba).

## 10. Aceptación

El 15 de diciembre de 2026, la 012 quedó **aceptada con salvedades** por la decisión 48. No hubo una frase propia de los fundadores para la 012: su aceptación es la que pidieron en el primer literal de esa decisión, que recrea con agentes su parte y deja su prueba para el uso real. Rige con el merge del #200 (GO definitivo de GPT sobre `c0ca80c`, run 49590848988; merge `86ff758`, despliegue de Vercel verificado) y del PR documental de este cierre, con su GO (48.7).
