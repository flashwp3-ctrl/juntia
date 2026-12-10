# Contrato · Notas de inventario de la Distribución mensual

> Las notas que la spec («Lo que hace falta para pasar a Plan», punto 4), la
> decisión 34.11 y ADR-021 §7 dejan al Plan: ADR-013, el contrato de borrado
> (`scope.sql`, `closure.sql`), la exportación y la copia con su restauración. Se
> **aplican** en el PR A; este documento fija qué se escribe. **T050 sigue
> abierta** (29.22): nada de esto autoriza un borrado.

## 1. Nota de inventario de ADR-013 (tablas controladas)

Se añade a ADR-013, en el PR A, una nota fechada con esta lista (ADR-021 §7.1):

| Tabla | Controlada | `authenticated` | `juntia_writer` | `juntia_figures_reader` |
| --- | --- | --- | --- | --- |
| `distributions` | sí (versión, ADR-013 §2) | sin privilegios directos; lee por las dos lecturas | `select`, `insert`, `update` (columnas de §1 del data model), por RLS | — |
| `distribution_revisions` | sí (importes) | ídem | `select`, `insert`, por RLS | — |
| `distribution_allocations` | sí (importes) | ídem | `select`, `insert`, por RLS | — |
| `distribution_provision_marks` | sí (referencias a metas) | ídem | `select`, `insert`, por RLS | — |
| `distribution_shared_figures` | sí (importes) | ídem; RLS de dueña | `select`, `insert`, por RLS | `select`, por su política propia |

- **Funciones `security definer`**, con su justificación:
  - las tres de escritura en `juntia_private`, de `juntia_writer`: el patrón de
    ADR-013 (§3);
  - `juntia_private.distribution_figures`, de `juntia_figures_reader`: la única
    puerta de la pareja a la cifra de lo común (ADR-021 §2.3).
- **Rol `juntia_figures_reader`**: `nologin`, sin `BYPASSRLS`, no es miembro de
  `juntia_writer` ni al revés; grants y política de
  [db-api.md](db-api.md), «Privilegios».
- Las lecturas son `security invoker` y no dan `usage` sobre `juntia_data` a
  `authenticated` (como la 006 y la 007).

## 2. Borrado de cuenta (FR-091; 25.3; ADR-021 §7.3)

Se amplían en el PR A, en todas sus partes, `scripts/account-deletion/` y
`specs/005-gate-mvp-1/contracts/account-deletion.md`:

| Parte | Qué se añade |
| --- | --- |
| `scope.sql` | `del_distributions`: las raíces con `owner_user_id ∈ del_users` o `group_id ∈ del_groups`; por su raíz, `del_distribution_revisions`, y por sus revisiones, asignaciones, marcas y cifras. Además, toda fila que nombre a una persona del alcance (`created_by`, `updated_by`, `user_id`) |
| Columnas que nombran personas | `distributions.owner_user_id`, `created_by`, `updated_by`; `distribution_revisions.created_by`; `distribution_shared_figures.user_id` |
| `closure.sql` y las comprobaciones de `scope.sql` | `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`, sin borrar nada, si: una revisión de Nosotros de un grupo fuera de `del_groups` la escribió alguien del alcance; una asignación o marca del alcance apunta a una meta fuera de `del_goals`, o una de fuera a una meta del alcance; una cifra con `group_id` no nulo fuera de `del_groups` |
| `del_counts`, `del_ids` | Las cinco tablas; identificadores de raíces y revisiones |
| `delete-account.sql` | Asignaciones, marcas y cifras → revisiones → raíz → (después) grupos, metas y personas |
| Triggers | Ninguno nuevo se suspende: los de solo inserción y de la raíz exceptúan al dueño de la tabla (`[V]` 6) |
| Auditoría | `distribution` en `del_entities`; la de Yo, por `visible_to_user_id`. **F87-1 se mantiene** |
| Restos y fase 3 de `run.mjs` | La consulta independiente gana una rama por **personas** (`owner_user_id`, `created_by`, `updated_by`, `user_id`), **raíces** (`distribution_id`), **revisiones** (`revision_id`), **metas** (`goal_id`) y **grupos** (`group_id` de la raíz y de la cifra, y su par en `group_members`), contra los `del_ids`, y la clave `distributions_group` |
| Prueba | `tests/integration/account-deletion.test.ts`: persona con Yo; pareja completa con Nosotros y las dos Yo; cierre negativo para cada caso de la fila `closure.sql`; fase 3 sin restos |

**Guardia operativa** (como 007): desde que se aplica la migración del PR A en
producción hasta que el PR A está mergeado, con su ensayo de borrado en verde y
`closure.sql` ejecutado en solo lectura (`begin`/`rollback`) en producción sin
paradas, el borrado administrativo de cuentas sigue suspendido. **Levantar la
guardia de A1 (T050) es de los fundadores** y esta spec no la toca.

## 3. Exportación (FR-090; §15.5; ADR-021 §7.2)

La forma exacta está en [research.md](../research.md) R15. Resumen del contrato:

- JSON: tres claves nuevas al final (`distribution_me`, `distribution_us`,
  `distribution_shared_figures`); CSV: seis `record_type` nuevos después de los
  existentes. Lo que ya se exporta no cambia (ni claves, ni secciones, ni
  columnas, ni orden).
- Solo por `distribution_screen` y `distribution_history`.
- Sin UUID internos, sin `seq`, `part`, `op` crudo, `version`, claves ni cursores.
- Byte a byte para Bruno con y sin cambios del Yo de Ana que no cambian su cifra.
- Pruebas: `tests/integration/export.test.ts` y `planning-export.test.ts`
  (las colecciones previas, intactas), y `distribution-privacy.test.ts` (byte a
  byte).

## 4. Copia y restauración (FR-092; ADR-021 §7.4)

El detalle está en [research.md](../research.md) R11. Archivos que cambian en el
PR A:

| Archivo | Cambio |
| --- | --- |
| `scripts/order-restore-data.mjs` | Las cinco tablas en su orden; el protocolo `distribution` anidado, inicio al final de los inicios y final al principio de los finales |
| `supabase/restore/distribution-load-start.sql` | Nuevo: propiedades iniciales, indicador propio encendido |
| `supabase/restore/distribution-load-end.sql` | Nuevo: drenado específico, vuelta a diferida, indicador apagado y comprobado |
| `supabase/restore/check-invariants.sql` | Indicador apagado e invariantes de ADR-021 §7.4 (con R5 y R6) |
| `supabase/restore/distribution-equivalence.sql` | Nuevo, solo del ensayo: huella de la pantalla y del historial por persona, contexto y mes |
| `scripts/restore-drill.sh` | Siembra con Recurrentes y distribución; equivalencia funcional; N12 |
| `tests/support/corrupt-restore-distribution.mjs` | Nuevo: una copia alterada por invariante |
| `supabase/tests/12_restore_schema.test.sql` | Indicador, excepción solo del dueño, `authenticated` no puede usarla ni con el indicador encendido; controles negativos |
| `tests/restore-data.test.ts` | Orden, composición con los dos módulos y orden de los finales |
| `tests/integration/restore-distribution.test.ts` | Nuevo, en `integration-locks`: carga real con `rollback` |
| `docs/TESTING.md` | Sección «Distribución (008) · ampliación» del protocolo de restauración (AGENTS §17) |

**Autorización del cambio del protocolo** (AGENTS §17, como la 006 y la 007): la
ampliación del protocolo de restauración necesita la autorización de los
fundadores en el PR A. ADR-021 §7.4 ya la describe; el PR A la cita y pide el
literal antes del merge.
