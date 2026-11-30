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
| **A** | `14_outings.test.sql` (RLS de las dos tablas con Sara, Tomás y Ana; compatibilidad de FR-012; bloqueo, ADR-015 V3; cascada, V1; auditoría de las cinco operaciones y de la eliminación con privados, V5 y V7; idempotencia); `14a_outing_tables.test.sql` (columnas, restricciones y permisos); `14b_outings_privacy.test.sql` (cada vista y función con tres cuentas, incluidos recuentos y fechas, V2 y V6); `14c_outings_move.test.sql` (Mover a Pareja y Deshacer en los cuatro casos de research R7, y que la excepción no se alcanza por llamada directa; el Deshacer de D2 con el plan privado elegible, cerrado y eliminado en la ventana, con su evento privado invisible para la otra persona, la misma clave sin segunda escritura y el total del plan antes de mover, después de mover y después de deshacer, D-9) | `src/domain/outings`: total, desglose, presupuesto, `plan_paid`, `plan_share` y la matriz de Q24 con D-1 a D-4 de `dataset.md`; `pickSuggestedOuting` con los tres niveles de desempate de D1 y las fechas parciales (D-10) | `outings.test.ts` (invariancia por etiqueta y transición de financiación de la matriz de Q24, V4 y V8; SC-001); `outings-races.test.ts` (cerrar frente a asociar, editar con versión vieja); `export.test.ts` y `planning-export.test.ts` ampliados (R14); `account-deletion.test.ts` ampliado (R15) | — | — |
| **B** | — | — | ampliaciones de lectura que salgan de las pantallas | selector (sugerencia sin preselección, cambio de contexto), bloqueo en la interfaz (FR-082), estados de FR-071, «Quién pagó» solo en compartidos | área nueva `planes` en `tests/a11y/route-registry.ts` (lista y detalle) |
| **C** | `15_covers.test.sql` (RLS de `storage.objects` con tres cuentas, ADR-014 V1; `cover_photos`; enlazar solo `ready` y solo en plan activo) | validador de la lista blanca de JPEG (ADR-014 V4) | `covers.test.ts` (ruta de lectura: `200`, `404` tras desenlazar, `304` sin descarga, V2; reemplazo y barrido, V5) | `CoverPicker` y fallback | portada en el detalle |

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

## Coste estimado en minutos de Actions

Con unos 9–10 min por run completo y dos o tres runs por PR de código (el gate y
las rondas de revisión), Planes cuesta del orden de **60–90 min**, el 3–5 % de los
2.000 min del mes, **sin contar el laboratorio**.

**CLS (SC-007).** Sin job nuevo. El PR B añade `/actividad/planes` y
`/actividad/planes/[id]` al registro de rutas del arnés de CLS de la 005, y el
gestor lanza el job `release` a mano una vez, solo con esos tramos
(`release_legs`), antes de la aceptación. Son unos 10–20 min más, según cuántos
tramos haya que partir. No es del gate.
