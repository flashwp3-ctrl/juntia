# Evidencia · 010 Cuentas, activos y patrimonio

Evidencia de la spec 010, que se va completando a medida que se cierran sus tareas. El cierre documental la completará con los criterios de éxito y lo que siga abierto.

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#186):** dominio, migraciones, adaptador y pruebas (T001 a T018). Lo fusionaron los fundadores el 12 de diciembre de 2026, en `f2f98f5`.
- **PR B (#187):** la interfaz (T020 a T033). HEAD `bc550dd`, con el gate completo en verde (run 49048508282; e2e en 224 s y a11y-session en 423 s). Está en borrador; faltan GPT y el merge.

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
