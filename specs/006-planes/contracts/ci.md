# Contrato · Pruebas y CI de Planes

Aplica ADR-011, `docs/TESTING.md`, Q20 y FR-080 a FR-082. **Las cifras de tiempo
son estimaciones** sobre los jobs del gate de P0-4 (`app`, `db`, `e2e`,
`a11y-session`); las mide el gate de cada PR. Ningún presupuesto se mueve porque
una medición lo supere (`AGENTS.md` 13a).

## Specs E2E

**Cero nuevas** (Q20; FR-082; MVP-2 mantiene el tope de P0). La spec 3, «Pareja
50/50 y liquidación» (`tests/e2e/couple-settle.e2e.ts`), gana en el PR B un paso:
anotar un gasto compartido eligiendo un plan y comprobar su total en el detalle.
Las specs 1, 2 y 3 corren en cada PR; Planes no es un área con spec propia.

## Pruebas por PR y capa

| PR | pgTAP (`supabase/tests/`) | Dominio | Integración (`tests/integration/`) | Componentes | a11y |
| --- | --- | --- | --- | --- | --- |
| **A** | `14_outings.test.sql` (RLS de las dos tablas con Sara, Tomás y Ana; compatibilidad de FR-012; bloqueo, ADR-015 V3; cascada con **borrado físico** comprobado como dueño de la tabla, y contenido, actor real y clasificación de los eventos de la cascada, V1 y V5 (F125-4); auditoría de las cinco operaciones, V7; idempotencia; firmas de R10: cerrar y reabrir con versión, y selección obsoleta en `tag_expenses` (F125-7)); `14a_outing_tables.test.sql` (columnas, restricciones y permisos); `14b_outings_privacy.test.sql` (cada vista y función con tres cuentas, incluidos recuentos y fechas, V2 y V6); `14c_outings_move.test.sql` (Mover a Pareja y Deshacer en los cuatro casos de research R7. Para la excepción (F125-3): `insert` directo en un plan cerrado como `authenticated` y como `juntia_writer`, rechazado; permisos reales de `juntia_outing_relay` (sin login ni miembros, dueño solo de las dos funciones, privilegios iguales a los de `juntia_writer`, `set role` imposible para `juntia_writer` y `authenticated`); cadena histórica, concurrente o con `update` de un sucesor antiguo, sin ningún camino a un plan cerrado; relación no recíproca, sucesor anulado, otro plan o plan privado, rechazados por el trigger; Mover a Pareja y Deshacer dentro de `savepoint` activo, liberado y abortado; `update` de una etiqueta imposible también como dueño; el Deshacer de D2 con el plan privado elegible, cerrado y eliminado en la ventana, con su evento privado invisible para la otra persona, la misma clave sin segunda escritura y el total del plan antes de mover, después de mover y después de deshacer, D-9; y los siete casos F1–F7 de F125-5 en D-9: sin plan original con S etiquetado en la ventana (inverso), privado elegible con S etiquetado, compartido con S cambiado de plan o sin plan, compartido cerrado por el relevo, compartido eliminado y repetición idempotente, cada uno con las cifras de los planes afectados, idénticas antes de mover y después de deshacer, y sin rastro de R para Tomás) | `src/domain/outings`: total, desglose, presupuesto, `plan_paid`, `plan_share` y la matriz de Q24 con D-1 a D-4 de `dataset.md`; `pickSuggestedOuting` con los tres niveles de desempate de D1, las fechas parciales y «hoy» en Bogotá cerca de medianoche (D-10; F125-15); límites de aritmética entera de research R4 (F125-8) | `outings.test.ts` (invariancia por etiqueta y transición de financiación de la matriz de Q24, V4 y V8; SC-001; idempotencia del alta compuesta de R8: repetición idéntica, misma clave con otro plan, respuesta perdida tras el commit, fallo de la etiqueta después de crear el gasto y dos envíos concurrentes, F125-1; el adaptador de `main` tolera los campos nuevos de Mover a Pareja, R18); `outings-races.test.ts` (los cruces de research R9, F125-6, y editar con versión vieja); `export.test.ts` y `planning-export.test.ts` ampliados (R14); `account-deletion.test.ts` ampliado con el ensayo de borrado administrativo de research R15: plan compartido cerrado, privado en compartido y evento con actor Tomás y `visible_to_user_id` = Sara; cero filas del alcance, ningún evento con actor nulo y los triggers reactivados (F125-17); la cadena concurrente confirmada después de empezar la transacción, rechazada por el relevo (F125-3, ronda 3) | — | — |
| **B** | — | — | ampliaciones de lectura que salgan de las pantallas | selector (sugerencia sin preselección, cambio de contexto), bloqueo en la interfaz (FR-082), estados de FR-071, «Quién pagó» solo en compartidos | área nueva `planes` en `tests/a11y/route-registry.ts` (lista y detalle) |
| **C** | `15_covers.test.sql` (políticas de `storage.objects` de P-1 con tres cuentas, ADR-014 V1; `cover_photos`; las cinco comprobaciones de `attach_cover`) | validador de la lista blanca de JPEG (ADR-014 V4) | `covers.test.ts` (ruta de lectura: `200`, `404` tras desenlazar, `304` sin descarga y `404` con bytes no validados, V2 y F125-2; tope de cuerpo, F125-12; las siete situaciones del ciclo de vida, F125-9; reemplazo y barrido, V5; los tres modos de `covers-reconcile`, F125-10); `export.test.ts` y `planning-export.test.ts` con los metadatos de portada (F125-10) | `CoverPicker` y fallback | portada en el detalle |

## Estimación por job

Base: el gate de P0-4 (presupuesto de 660 s en `e2e` y `a11y-session`; aviso a
600 s).

| PR | `app` | `db` | `e2e` | `a11y-session` |
| --- | --- | --- | --- | --- |
| A | +5–10 s | +30–60 s (cuatro archivos pgTAP y dos de integración) | 0 | 0 |
| B | +10–20 s (componentes) | 0–5 s | +10–20 s (un paso en la spec 3) | +30–60 s (dos rutas nuevas, claro y oscuro) |
| C | +5 s | +15–30 s (Storage local) | 0 | +10–20 s |

Si el `db` de P0-4 queda por encima de ~570 s con el PR A, los archivos 14 se
reparten en un segundo shard antes de pedir el gate (no se quita ningún caso). Lo
decide la medición del primer gate, no esta tabla.

## Iteración y gate

- Se itera con el PR en borrador, con `npm run verify` en local y las capas de base
  de datos contra `juntia-dev` (decisión 18; `docs/TESTING.md` §2), un agente a la
  vez. Su salida no es evidencia.
- **Ningún agente lanza CI.** El gestor marca el PR como listo cuando la revisión
  adversarial da GO, y ese run es el gate.
- Este PR de Plan, el de Tasks y el de cierre documental son solo `.md` (y `.png`
  bajo `specs/` si hay capturas): no disparan CI (`AGENTS.md` 15a).

## Coste en minutos de Actions (F125-14)

Son dos medidas distintas:

- **Duración de reloj** de un run: lo que tarda el job más lento, porque los jobs
  corren en paralelo. En el gate de P0-4, unos 6–11 min.
- **Minutos facturados:** la suma de los jobs, cada uno redondeado al minuto. En
  P0-4, unos 9–10 min por run completo, que es lo que cuenta contra los 2.000 del
  mes.

**No se presupuestan runs por ronda de revisión.** Las rondas se iteran en
borrador, sin CI (`AGENTS.md` 15a). Lo previsto es **un gate por PR de código**
(A, B y C) al marcarlo como listo: unos **30 min facturados**, el 1,5 % del mes.
Si un gate falla y hace falta otro run, se suma su coste real; el gestor lo
registra, y esta tabla no lo da por supuesto.

**CLS (SC-007).** Sin job nuevo. El PR B añade `/actividad/planes` y
`/actividad/planes/[id]` al registro de rutas del arnés de CLS de la 005, y el
gestor lanza el job `release` a mano una vez, solo con esos tramos
(`release_legs`), antes de la aceptación. Son unos 10–20 min más, según cuántos
tramos haya que partir. No es del gate.
