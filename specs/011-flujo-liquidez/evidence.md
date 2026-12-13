# Evidencia · 011 Flujo y liquidez

Evidencia de la spec 011. **En curso**: el PR A está en producción y el PR B (la interfaz) está abierto.

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#191):** dominio, migraciones, adaptador y pruebas (T001 a T018). GPT dio el GO condicionado sobre `e5a39b2` (F191-01, lo descriptivo de `cash_flow_month` que piden los comps) y el **GO definitivo sobre `6010c47`**. Gates: runs 49077098962 y 49080983986. Lo fusionaron los fundadores en `cd08925`.
- **PR B:** la interfaz (T020 a T033). Abierto en borrador; su evidencia se registra al cerrarlo.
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
