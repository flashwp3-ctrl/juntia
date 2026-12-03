# Contrato · Dataset fijo de Planes (FR-080)

FR-080 pide «un dataset fijo que la etapa Plan define». Es este. **Todas las cifras
son hipotéticas**, como las de la spec, y no forman parte del dataset dorado de
MVP-1. Las pruebas de dominio, integración y pgTAP lo construyen con fixtures en
`tests/fixtures/outings/` (PR A); los comps pueden usar otras cifras
(`design-comps.md`), y las pruebas usan estas.

Personas: **Sara** (entró primero a la pareja, `join_order` 1) y **Tomás**
(`join_order` 2). Una tercera cuenta, **Ana**, sin relación con la pareja, para las
pruebas de RLS. Importes en pesos colombianos.

## D-1 · «Cartagena», compartido, 5–9 dic 2026, presupuesto $3.000.000

| Gasto | Categoría | Importe | Pagó | Reparto | Asignación Sara / Tomás |
| --- | --- | --- | --- | --- | --- |
| C1 Tiquetes | `transport` | 900.000 | Sara | 50/50 | 450.000 / 450.000 |
| C2 Hotel | `other` | 800.000 | Tomás | 50/50 | 400.000 / 400.000 |
| C3 Almuerzo | `restaurants` | 180.000 | Sara | 50/50 | 90.000 / 90.000 |
| C4 Cena | `restaurants` | 220.000 | Tomás | 50/50 | 110.000 / 110.000 |
| C5 Lancha | `entertainment` | 200.000 | Sara | Porcentaje 70/30 | 140.000 / 60.000 |
| C6 Mercado | `market` | 100.000 | Tomás | Importe | 40.000 / 60.000 |
| V1 Taxi, **anulado** | `transport` | 50.000 | Sara | 50/50 | — |
| P1 Recuerdo, **privado de Sara** | `shopping` | 150.000 | Sara | — | — |
| N1 Mercado de la semana, **sin plan** | `market` | 75.000 | Tomás | 50/50 | 37.500 / 37.500 |

**Resultado esperado del detalle (igual para Sara y para Tomás, con P1 y sin P1):**

- Total: **$2.400.000** («Gastaron en Cartagena»). V1, P1 y N1 no cuentan.
- Presupuesto: 80 %, estado `within`, «Quedan $600.000» (US-2, escenario 1).
- Desglose (porcentaje entero con mayor residuo, research R5): `transport`
  900.000 (38 %), `other` 800.000 (33 %), `restaurants` 400.000 (17 %),
  `entertainment` 200.000 (8 %), `market` 100.000 (4 %).
- Quién pagó: Sara pagó **1.280.000** y le corresponden **1.230.000**, diferencia
  **+50.000**; Tomás pagó **1.120.000** y le corresponden **1.170.000**, diferencia
  **−50.000**. Comprobación: 1.280.000 + 1.120.000 = 2.400.000; 1.230.000 +
  1.170.000 = 2.400.000.
- Línea aparte, solo para Sara: «Tus gastos privados en este plan · $150.000 ·
  Solo tú lo ves». Para Tomás no existe, ni con cero.

**Variantes de presupuesto** (sobre D-1, añadiendo un gasto compartido C7 en
`transport`, pagado por Sara, 50/50):

| Variante | C7 | Total | Estado | Texto |
| --- | --- | --- | --- | --- |
| Cerca | 150.000 | 2.550.000 | `near` (85 %) | «Cerca del límite» y «Quedan $450.000» |
| Excedido | 900.000 | 3.300.000 | `over` (110 %) | «Se pasaron por $300.000» (US-2, escenario 2) |
| Sin presupuesto | — | 2.400.000 | `none` | sin barra, ni restante, ni exceso, ni «$0» |

## D-2 · «Boda de Ana», compartido, sin presupuesto (US-2, escenario 6)

| Gasto | Categoría | Importe | Pagó | Reparto | Meta |
| --- | --- | --- | --- | --- | --- |
| B1 Regalo | `shopping` | 400.000 | Sara | 50/50 | meta compartida «Regalos», uso aplicado de 400.000 (U = A) |
| B2 Comida | `restaurants` | 300.000 | Sara | 50/50 | — |
| B3 Transporte | `transport` | 160.000 | Tomás | 50/50 | — |

Esperado: total **$860.000**; `shopping` suma 400.000; línea «Pagado con la meta
Regalos · $400.000», sin asignar a nadie; Sara pagó 300.000 y le corresponden
230.000 (+70.000); Tomás pagó 160.000 y le corresponden 230.000 (−70.000).

## D-3 · Matriz de Q24

La de la spec, US-2, «Matriz de aceptación de Q24», sin cambiar ninguna cifra: un
gasto compartido de A = $400.000 pagado por Sara, 50/50, con la meta compartida
«Regalos», en sus nueve casos (uso parcial, solicitud pendiente sin y con fondos
propios, aprobada, rechazada o cancelada, quitar el uso desde un solo uso y desde
la aprobada, anular desde la aprobada, editar con un uso vivo). Cada caso, con las
dos comparaciones de la spec (invariancia por etiqueta y transición de
financiación).

## D-4 · `plan_share` con uso de meta (FR-080, F95-2)

| Caso | A | Asignación Sara / Tomás | U | `plan_share` Sara / Tomás |
| --- | --- | --- | --- | --- |
| 50/50, base impar | 400.001 | 200.001 / 200.000 | 150.000 | **125.001 / 125.000** |
| Porcentaje 70/30 | 400.000 | 280.000 / 120.000 | 150.000 | 175.000 / 75.000 |
| Importe | 400.000 | 300.000 / 100.000 | 150.000 | 187.500 / 62.500 |
| Importe con 0 | 400.000 | 400.000 / 0 | 100.000 | 300.000 / 0 |

En todos: Σ `plan_paid` + Σ líneas de meta = A; Σ `plan_share` = Σ `plan_paid`;
`transaction_allocations` sin modificar.

## D-5 · «Ir al pueblo», privado de Sara, sin fechas ni presupuesto (US-4)

Cuatro gastos privados de Sara ya anotados, sin plan: `transport` 60.000, `market`
85.000, `restaurants` 45.000, `other` 30.000. Tras «Añadir gastos»: total
**$220.000** («Gastaste en Ir al pueblo»), sin barra de presupuesto y sin «Quién
pagó». Repetir la operación con la misma clave no cambia nada.

## D-6 · Histórico y bloqueo (US-5)

- «Cartagena 2024», compartido, **cerrado**, con D-1 sin P1: aparece en el
  histórico con «Gastaron $2.400.000» y no aparece en Anotar ni en Editar gasto.
- Editar el importe de C3 de 180.000 a 200.000 con el plan cerrado: el total pasa a
  2.420.000 y el plan sigue cerrado.
- Anular C4: el total baja 220.000 y la etiqueta de C4 se conserva.
- «Ir al pueblo 2025», privado de Sara, **cerrado**, con un gasto privado: Mover a
  Pareja ese gasto se rechaza con `outingClosed` y no anula nada.

## D-7 · Eliminar con privados (US-3, escenarios 3 y 4; ADR-015 V5)

Plan compartido con dos gastos compartidos (C1 y C3) y P1. Confirmación previa:
3 para Sara y 2 para Tomás. Evento `outing / delete`: «2». Evento
`outing_tag / untag` con `visible_to_user_id` = Sara, también cuando elimina
Tomás. Después: C1, C3 y P1 siguen activos, con el mismo importe, reparto,
contexto, categoría, fecha y versión (SC-004).

## D-9 · Deshacer de Mover a Pareja (D2 (a) y F125-5, 30 nov 2026)

«Ir al pueblo», privado de Sara y **activo**, con un gasto privado G de 85.000
(`market`). Total del plan antes de mover: 85.000.

| Caso | Entre mover y deshacer | Después de deshacer |
| --- | --- | --- |
| Elegible | nada | el privado restaurado está en «Ir al pueblo»; total 85.000; `outing` = «Ir al pueblo»; evento `outing_tag / tag` con `visible_to_user_id` = Sara |
| Plan cerrado en la ventana | Sara cierra «Ir al pueblo» | el Deshacer se hace; el privado restaurado queda sin plan; total del plan 0; `outing: null` y `outing_skipped` = «Ir al pueblo» |
| Plan eliminado en la ventana | Sara elimina «Ir al pueblo» | el Deshacer se hace; el privado restaurado queda sin plan; `outing: null` y `outing_skipped: null` (F125-18) |
| Repetir con la misma clave | — | el mismo resultado, sin segunda escritura ni segundo evento |

En todos: después de mover, el total del plan es 0 (el privado original está
anulado y el compartido no lleva el plan privado), y el gasto compartido cuenta
en Nosotros. Después de deshacer, el gasto cuenta una sola vez: G anulado, el
compartido anulado y solo el restaurado activo.

**Asociación original frente a la etiqueta de la ventana (F125-5, 30 nov 2026).**
Planes de la pareja: «Cartagena» (activo), «Boda de Ana» (activo) y «Cartagena
2024» (**cerrado**). H es un gasto privado de Sara de 40.000 (`restaurants`) que
Sara mueve a Pareja (S) y deshace (R). Entre mover y deshacer, Tomás o Sara tocan
la etiqueta de S, que es un gasto compartido y lo pueden editar los dos (20.12).

| Caso | Plan original de H | Etiqueta de S en la ventana | R después de deshacer | `outing` · `outing_skipped` |
| --- | --- | --- | --- | --- |
| F1 · inverso | ninguno | S se asocia a «Cartagena» | **sin plan** | `null` · `null` |
| F2 | «Ir al pueblo» (privado, elegible) | S se asocia a «Cartagena» | en «Ir al pueblo» | «Ir al pueblo» · `null` |
| F3 | «Cartagena» (compartido) | S pasa a «Boda de Ana» | en «Cartagena» (privado en plan compartido, Q6) | «Cartagena» · `null` |
| F4 | «Cartagena» (compartido) | se le quita el plan a S | en «Cartagena» | «Cartagena» · `null` |
| F5 | «Cartagena 2024» (compartido y **cerrado**) | ninguna; el plan cerrado no admite cambios | en «Cartagena 2024», por la excepción del relevo | «Cartagena 2024» · `null` |
| F6 | «Cartagena» (compartido) | Sara elimina «Cartagena» | sin plan | `null` · `null` (F125-18) |
| F7 · repetición | el de F3 | — | el Deshacer con la misma clave devuelve el mismo resultado, sin una segunda etiqueta ni un segundo evento | igual que F3 |

**Cifras esperadas en cada caso:**

- **La etiqueta de S** puesta o cambiada en la ventana se queda en S, que está
  anulado, como historial. «Boda de Ana» en F3 y «Cartagena» en F1 y F2 tienen
  después de deshacer **las mismas cifras que antes de mover**. S no cuenta en
  ningún total, desglose ni «Quién pagó».
- **«Cartagena» en F3 y F4:**
  - antes de mover, H cuenta solo en la línea «Tus gastos privados» de Sara
    (40.000);
  - con S activo y en el plan, 40.000 en el total compartido;
  - después de deshacer, vuelve a contar solo en la línea privada de Sara. Las
    cifras compartidas son las de antes de mover, idénticas para Sara y para Tomás
    (FR-021).

  Nunca cuenta dos veces a la vez.
- **Tomás** sí ve la etiqueta compartida de S, porque S es compartido: la de la
  ventana en F1 y F2, «Boda de Ana» en F3, «Cartagena 2024» en F5 y ninguna en F4
  ni en F6 (la cascada la borró). Nunca ve H ni R, ni su
  asociación privada original o restaurada (F3, F4 y F5: R en un plan compartido
  es un privado de Sara, Q6), ni el evento `outing_tag / tag` de R, que lleva
  `visible_to_user_id` = Sara.

**Quién observa qué (F125-16):**

| Actor | Qué hace o lee | Resultado esperado |
| --- | --- | --- |
| **Sara** | mueve G a Pareja y deshace; lee `outings_list`, `outing_detail` de «Ir al pueblo» y Actividad | las cifras de la tabla de arriba; Actividad muestra el privado restaurado con su etiqueta en el caso elegible y sin ella en los demás |
| **Tomás** | lee `outings_list`, `outing_detail` con el id de «Ir al pueblo», `outing_expenses`, `expense_outings`, Actividad de Nosotros y su exportación | ve S, que es compartido, **con la etiqueta compartida que tenga**: ninguna en este caso base; en F1 a F4, la de la ventana o la del plan compartido original. Tras deshacer, S está anulado y sale de Actividad activa y de toda cifra, con su etiqueta como historial (F125-16). **Nunca** ve H ni R, ni la asociación privada original de H, ni la restaurada de R. «Ir al pueblo» no aparece en ninguna lista, y su id da `outingNotFound`. Ninguna cifra suya cambia por la etiqueta |
| **Ana** (tercera cuenta) | las mismas lecturas que Tomás y una llamada directa a `undo_reclassify_to_shared` con el id del gasto compartido | nada visible en ninguna lectura; el Deshacer da `undoNotAvailable`, como hoy |
| **Inspección privilegiada** (pgTAP, como dueño de las tablas) | `audit_events` y `outing_transactions` | en el caso elegible, un `outing_tag / tag` con `actor_user_id` y `visible_to_user_id` = Sara; en los no elegibles, ningún evento de etiqueta para el restaurado; con la clave repetida, ningún evento ni fila más |
| **Sara, Tomás y Ana como `authenticated`** | `select` directo de `audit_events` | falla o devuelve 0 filas |

## D-10 · Sugerencia de Anotar y tarjeta de Inicio (D1 (b), 30 nov 2026)

«Hoy» es la fecha en `America/Bogota` (research R19). Hoy = 6 dic 2026, en
Nosotros. Planes compartidos y activos:

| Plan | `starts_on` | `ends_on` | `created_at` | ¿Elegible? |
| --- | --- | --- | --- | --- |
| E1 | 5 dic | 9 dic | 1 nov | sí |
| E2 | 5 dic | — | 3 nov | sí (solo inicio, hoy ≥ inicio) |
| E3 | — | 10 dic | 4 nov | sí (solo fin, hoy ≤ fin) |
| E4 | — | — | 5 nov | no (sin fechas) |
| E5 | 7 dic | 9 dic | 6 nov | no (empieza mañana) |
| E6 | 1 dic | 9 dic, **cerrado** | 7 nov | no (cerrado) |

Esperado: entre E1, E2 y E3 gana el de `starts_on` más reciente. E1 y E2 empatan
(5 dic) y E3 no tiene inicio, así que queda detrás. Desempata `created_at`: gana
**E2**. Con E1 y E2 iguales también en `created_at`, gana el de mayor `id`. Los
planes sin inicio quedan detrás de cualquiera con inicio (decisión del plan para
completar el orden). En Yo, la misma regla sobre los planes elegibles en ese contexto
y superficie (D-10b).

**Cerca de medianoche (F125-15).** Con un plan E7 que termina el 6 dic y sin otro
elegible: a las 23:59 del 6 dic en Bogotá (04:59 UTC del 7 dic) E7 todavía se
sugiere; a las 00:00 y a las 00:01 del 7 dic en Bogotá (05:00 y 05:01 UTC) ya no.
Un plan que empieza el 7 dic empieza a sugerirse a las 00:00 de Bogotá, no a las
00:00 UTC.

## D-10b · Elegibilidad por contexto: Inicio y Anotar (D3, 2 dic 2026; maestro, 27.17)

Hoy = 6 dic 2026 en Bogotá. Mira **Sara**. Planes activos:

| Plan | De quién | `starts_on` | `ends_on` | `created_at` |
| --- | --- | --- | --- | --- |
| F1 | personal de Sara | 4 dic | 8 dic | 1 nov |
| F2 | de la pareja | 5 dic | 9 dic | 2 nov |
| F3 | personal de **Tomás** | 6 dic | 7 dic | 3 nov |

En F2 hay $2.400.000 de gastos compartidos y un gasto **privado** de Sara de $150.000 (Q6).
Presupuesto de F2: $3.000.000.

| Superficie y contexto (Sara) | Elegibles | Esperado |
| --- | --- | --- |
| Inicio · Yo | F1 y F2 | **F2** (inicio más reciente: 5 dic > 4 dic), con «Gastaron $2.400.000» y «Quedan $600.000» |
| Inicio · Nosotros | F2 | **F2**, con las mismas cifras |
| Anotar · Yo (regresión) | F1 | **F1** |
| Anotar · Nosotros | F2 | **F2** |

- **F3 nunca sale** para Sara, aunque su inicio sea el más reciente: un plan personal ajeno no llega a su lectura
  (`outings_list` con la RLS de quien lee) y, aunque llegara, no es elegible.
- **Privacidad (Q6, Q9 y 27.5):** los $150.000 privados de Sara no entran en el total de F2 en ninguna tarjeta, ni en el
  consumo del presupuesto, ni en el porcentaje, ni en «Quedan». Su total sigue siendo $2.400.000.
- Las fechas y el desempate son los de D-10.

## D-10c · La misma tarjeta de la pareja para los dos (D3; revisión del #136, F136-7)

D-10b solo mira a Sara. En Inicio · Yo de **Tomás**, F3 ganaría por su inicio (6 dic), así que D-10b no acredita que los
dos vean la misma tarjeta. D-10b se queda como está. Esta variante pone el plan de la pareja como ganador para los dos.

Hoy = 6 dic 2026 en Bogotá. Planes activos:

| Plan | De quién | `starts_on` | `ends_on` | `created_at` |
| --- | --- | --- | --- | --- |
| G1 | personal de Sara | 4 dic | 8 dic | 1 nov |
| G2 | de la pareja | 5 dic | 9 dic | 2 nov |
| G3 | personal de Tomás | 3 dic | 7 dic | 3 nov |

En G2 hay $2.400.000 de gastos compartidos, un gasto **privado** de Sara de $150.000 y uno **privado** de Tomás de
$90.000 (Q6). Presupuesto de G2: $3.000.000.

| Quién · superficie y contexto | Elegibles | Esperado |
| --- | --- | --- |
| Sara · Inicio · Yo | G1 y G2 | **G2** (5 dic > 4 dic) |
| Sara · Inicio · Nosotros | G2 | **G2** |
| Tomás · Inicio · Yo | G3 y G2 | **G2** (5 dic > 3 dic) |
| Tomás · Inicio · Nosotros | G2 | **G2** |

En las cuatro tarjetas:

- «Gastaron $2.400.000»;
- consumo del presupuesto: **80 %**;
- «Quedan $600.000».

Ni los $150.000 de Sara ni los $90.000 de Tomás entran en el total, el consumo, el porcentaje ni en «Quedan».

**Lo que trae el servidor (privacidad, Q6, Q9 y 27.5).** La respuesta de Inicio, con el HTML y la carga RSC, no trae
datos privados de la otra persona, en ninguna de las dos direcciones:

- la de Sara no trae G3 (ni su id ni su nombre) ni el gasto privado de Tomás (ni su importe ni su descripción);
- la de Tomás no trae G1 ni el gasto privado de Sara.

Lo propio de cada uno puede venir en su respuesta. Se comprueba con las dos sesiones contra `juntia-dev`, con datos de
prueba.

## D-8 · Volumen

Un plan compartido con 200 gastos compartidos de 10.000 cada uno (total 2.000.000),
para la lista paginada, la lectura única del detalle y el estado de 06·6.
