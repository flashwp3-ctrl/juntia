# Evidencia · 011 Flujo y liquidez

Evidencia de la spec 011. **Cerrada: aceptada con salvedades el 13 de diciembre de 2026** (decisión 44).

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#191):** dominio, migraciones, adaptador y pruebas (T001 a T018). GPT dio el GO condicionado sobre `e5a39b2` (F191-01, lo descriptivo de `cash_flow_month` que piden los comps) y el **GO definitivo sobre `6010c47`**. Gates: runs 49077098962 y 49080983986. Lo fusionaron los fundadores en `cd08925`.
- **PR B (#193):** la interfaz (T020 a T033). Pre-revisión del gestor en `fd91177` (A1, M1 a M4, B1 a B6 y los puntos visuales). GPT dio el GO condicionado sobre `160d8f2` (F193-01, la hoja de quitar el vínculo se desmontaba con una escritura sin resolver; F193-02, faltaba marcar las metas logradas o archivadas), corregidos en `7a5bdeb` con cuatro pruebas nuevas, y el **GO definitivo sobre `7a5bdeb`**. Gate: run 49148292667. Lo fusionaron los fundadores en `8b730d2` el 13 de diciembre de 2026.
- **Documentación, comps y Clarify:** #188 y #190, fusionados. Los comps se aprobaron en la decisión 42.

## 2. Producción (T018)

Las migraciones se aplicaron en producción el **13 de diciembre de 2026**, con el «sí» del fundador.

1. **Antes de escribir, solo lectura (13 de diciembre de 2026):**
   - producción tenía 7 movimientos de prueba (el último, del 21 de noviembre de 2026), 2 usuarios y 2 grupos;
   - había 0 créditos, 0 bienes, 0 metas y 0 recurrencias;
   - las dos tablas de Flujo (`goal_account_links` y `essential_expense_declarations`) no existían;
   - el dry-run listó exactamente `20261212140000_cash_flow_tables.sql` y `20261212140100_cash_flow_functions.sql`.
2. **Copia previa (32.4):** no se hizo, y es lo esperado, porque producción no tiene datos reales. El fundador lo autorizó con estas palabras: «Solo pruebas; sí, aplica».
3. **`db push --yes`:** aplicó las dos migraciones.
4. **Verificación:**
   - las 2 tablas, con RLS activada en las 2;
   - 5 políticas y 13 restricciones;
   - 8 funciones: las 5 públicas son `security invoker` y ejecutables por `authenticated`; las 3 escrituras privadas son `security definer` de `juntia_writer`; ninguna es ejecutable por `anon`;
   - el índice de `recurring_occurrence_links` por `transaction_id`;
   - los movimientos siguen en 7;
   - `migration list` coincide entre local y remoto, hasta `20261212140100`;
   - etiqueta `db-prod-2026-12-13-flujo`, sobre `6010c47`.
5. **Merge del #191:** lo hicieron los fundadores, en `cd08925`.
6. **`closure.sql` en solo lectura, tras el merge:** corrió dentro de una transacción con `rollback`, con el alcance de `main` y los 2 usuarios:
   - `users_in_scope`: 2;
   - `COUNTS` incluye `goal_account_links` y `essential_expense_declarations`, las dos en 0;
   - lo demás coincide con lo de antes: 7 movimientos, 2 grupos, 2 perfiles, 15 eventos de auditoría, 0 metas, 0 créditos y 0 bienes.
7. **Medición con el volumen D-8:** queda pendiente, sin sembrar. GPT la aceptó como pendiente sin bloquear T018.

## 3. Despliegue y presupuestos

- **Vercel:** el commit `8b730d2` de `main` reporta «Deployment has completed» (13 de diciembre de 2026). No se hizo una comprobación con sesión en producción: sin sesión, la ruta solo redirige a `/entrar`.
- **Presupuestos de CI** (run 49148292667): job `e2e` 259 s y `a11y-session` 408 s, ambos por debajo de 660 s. El caso de Flujo suma una prueba en `budgets.e2e.ts` y ninguna spec.

## 4. Verificaciones y criterios

| Qué | Dónde se comprobó | Estado |
| --- | --- | --- |
| V1 y V2 (F1 a F11 al peso; sin doble conteo de cuotas) | Pruebas de dominio, en el gate | hecho |
| V3 y V4 (privacidad; las escrituras) | pgTAP e integración, en el gate; F178-02 en `cash-flow-actions.test.ts` | hecho |
| V5 (métricas sin cambios; exportación, borrado y restauración) | Integración, ensayo de restauración en el gate y `closure.sql` en producción (§2) | hecho |
| V6 y SC-005 (sin términos prohibidos; lectura comprendida) | Prueba de componentes y T034 | hecho, ver §5 |
| SC-006 y SC-007 | T034 | ver §5 |
| SC-008 (axe, sin scroll horizontal, alerta de p95) | axe con sesión a 390 en el gate; alerta de p95 configurada | axe a 1440 **pendiente** |

## 5. T034 (fundadores)

El 13 de diciembre de 2026 Alejandro escribió, literalmente: «034 aprobado por nosotros». No indicó en qué versión ni en qué dispositivo lo probaron, ni el resultado criterio por criterio; aquí no se añade. Lo dijo antes de las correcciones F193-01 y F193-02 y antes del despliegue del PR B.

## 6. Lo que sigue abierto (salvedades)

- **axe a 1440** (lleva `@sweep`, fuera del gate): barrido manual, sin hacer.
- **Medición con el volumen D-8:** sin hacer y sin sembrar.
- **Revalidación con datos reales** (32.3): la fila de P2 en `specs/005-gate-mvp-1/evidence.md` sigue pendiente.
- **Copia previa:** con el primer dato real es obligatoria antes de cada migración de producción (32.4).
- **Fuera de la 011, para no perderlo:** en Patrimonio, un rechazo que no depende de la carga al reintentar borra el «desconocido» (el patrón que Flujo resuelve con `keepsUnknown`); T037 de la 009; T035 de la 010; `update_credit`; T050 de la 007.

## 7. Aceptación

El 13 de diciembre de 2026, tras el merge del #193 y el despliegue, el gestor preguntó cómo registrar la aceptación y Alejandro eligió, en nombre de los fundadores, la opción «Aceptada con salvedades» (decisión 44).
