# Evidencia · 010 Cuentas, activos y patrimonio

Evidencia de la spec 010. **Aceptada con salvedades el 12 de diciembre de 2026** (decisión 41; §5).

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#186):** dominio, migraciones, adaptador y pruebas (T001 a T018). Lo fusionaron los fundadores el 12 de diciembre de 2026, en `f2f98f5`.
- **PR B (#187):** la interfaz (T020 a T034). GPT dio el GO condicionado sobre `380adc2` (F187-01 y los vínculos múltiples) y el **GO definitivo sobre `54b5303`**, con el gate completo en verde (run 49052797478). Antes, el gate sobre `bc550dd` (run 49048508282) dio e2e en 224 s y a11y-session en 423 s, de 660. Lo fusionaron los fundadores el 12 de diciembre de 2026, en `802f8ef`. Vercel lo desplegó con éxito, y `/plan/patrimonio` responde en producción redirigiendo a la entrada sin sesión.
- **Documentación (#182), comps (#185) y Clarify:** ADR-023 se aceptó con el GO definitivo de GPT sobre `6f033bc`. El merge del #182 fue `e8ef085`, y cerró T000. Los comps se aprobaron en la decisión 39.

## 2. Producción (T018)

Las migraciones se aplicaron en producción el **12 de diciembre de 2026**, con el «sí» del fundador. Se siguió el orden que fijó GPT en su GO definitivo del #186, sobre `0e5016e`.

1. **Antes de escribir, solo lectura:**
   - producción tenía 7 movimientos de prueba (el último, del 21 de noviembre de 2026), 2 usuarios y 2 grupos;
   - había 0 créditos, 0 distribuciones, 0 recurrentes y 0 metas;
   - el dry-run listó exactamente `20261212130000_net_worth_tables.sql` y `20261212130100_net_worth_functions.sql`.
2. **Copia previa (32.4):** no se hizo, y es lo esperado, porque producción no tiene datos reales. El fundador lo autorizó con estas palabras: «Solo pruebas; sí, aplica».
3. **`db push`:** aplicó las dos migraciones.
4. **Verificación:**
   - 4 tablas `net_worth_*`, con RLS activada en las 4;
   - 12 políticas y 39 restricciones;
   - 10 funciones públicas, todas ejecutables por `authenticated` y ninguna por `anon`;
   - los movimientos siguen en 7, y hay 0 `net_worth_items`;
   - `migration list` coincide entre local y remoto, hasta `20261212130100`;
   - etiqueta `db-prod-2026-12-12-patrimonio`, sobre `0e5016e`.
5. **Merge del #186:** lo hicieron los fundadores, en `f2f98f5`. Vercel lo desplegó con éxito.
6. **`closure.sql` en solo lectura:** corrió dentro de una transacción con `rollback`, con el alcance de `main` y los 2 usuarios:
   - `users_in_scope`: 2;
   - `COUNTS` incluye `net_worth_items`, `net_worth_snapshots`, `net_worth_item_shares` y `net_worth_credit_links`, todas en 0;
   - lo demás coincide con lo de antes: 7 movimientos, 2 grupos, 2 perfiles, 15 eventos de auditoría y 15 registros de idempotencia.

## 3. Criterios de éxito

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| SC-001 · los casos sintéticos al peso | **Pasa** | `src/domain/net-worth/*`, con P1–P10, P2b, P4b, P5b y P8b al peso. Se suman las pruebas dirigidas del cálculo a una fecha (F186-01) |
| SC-002 · ninguna métrica existente cambia | **Pasa** | Las migraciones solo añaden objetos (`create function`). Las listas de auditoría e idempotencia son las anteriores más lo nuevo. La revisión adversarial del gestor y GPT (#186) lo verificaron; el gate completo pasa sin cambios en las suites existentes |
| SC-003 · nadie lee lo de Yo de otra persona | **Pasa** | `tests/integration/net-worth-privacy.test.ts`: P9 byte a byte y los avisos R10. pgTAP `19*` y la matriz de `01_privileges` |
| SC-004 · ediciones concurrentes | **Pasa** | `tests/integration/net-worth.test.ts`: dos sesiones sobre un elemento de Nosotros (P2b en los dos órdenes; el de «Tomás primero» falla si se quita el `for update`), dos fotos simultáneas y la carrera de la participación (JT802) |
| SC-005 · sin afirmaciones de disponibilidad ni «Activos» o «Pasivos» | **Pasa** | El barrido de `copy.netWorth` en RTL (T030), que en la implementación detectó una ayuda que decía «disponible» |
| SC-006 · alta de dos cuentas y un bien en < 4 min a 390 | **Pendiente (T035)** | La miden los fundadores; no se da por superada |
| SC-007 · cinco saldos con «Revisar saldos» en < 2 min a 390 | **Pendiente (T035)** | La miden los fundadores; no se da por superada |
| SC-008 · recorrido sin ayuda de US1 a US7 | **Pendiente (T035)** | Los dos fundadores; no se da por superada |
| SC-009 · axe, sin scroll horizontal y p95 | **Pasa** | a11y-session en verde (`tests/a11y/net-worth.a11y.ts`, claro y oscuro, de 360 a 1440). Capturas a 390 y 1440 sin scroll horizontal. La alerta de p95 está en `load.ts` (800 ms, ventana de 50; no bloquea, 34.27.5) |
| V6 · VoiceOver en iPhone con Safari | **Pendiente (T035)** | Los dos fundadores |

## 4. Lo que sigue abierto (salvedades)

- **T035:** SC-006, SC-007, SC-008 y VoiceOver en iPhone con Safari sobre US1 a US3. Lo hacen los dos fundadores. Queda pendiente, sin darse por superada.
  - *Sustituida (decisión 48; 15 dic 2026):* agentes «usuario nuevo» con datos ficticios registraron cuentas y un bien con el total exacto, actualizaron cinco saldos en bloque y ninguno sumó lo propio con la parte de Nosotros; un sustituto de VoiceOver recorrió US1 a US3. Pasan (SC-007) o pasan con observaciones (D7, D8 y B4, corregidos en el #200). No la hicieron los fundadores: los tiempos de SC-006 y SC-007 y VoiceOver real en iPhone quedan para el feedback del uso real (maestro, 48.3).
- **Revalidación con datos reales de K** (32.3): la fila «K · Cuentas, activos y patrimonio» de `specs/005-gate-mvp-1/evidence.md` sigue **pendiente**. Empieza con el uso con datos reales, y por la 36.3 eso ocurre cuando estén los siete bloques.
- **El primer bien o la primera cuenta reales:** la copia previa a cada migración de producción será obligatoria (32.4).
- **Mejoras registradas, no bloqueantes:** el a11y intermitente de `home-plan.a11y.ts` (`ERR_ABORTED` en `/`), que apareció una vez en el gate del #186 y no se repitió.

## 5. Aceptación

El 12 de diciembre de 2026, después del merge del #187 y su despliegue, Alejandro respondió en nombre de los fundadores, literalmente: «Aceptada con salvedades». Las salvedades son las del §4. Queda registrada en el maestro como la **decisión 41**.
