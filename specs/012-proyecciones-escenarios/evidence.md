# Evidencia · 012 Proyecciones y escenarios

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#197):** dominio, migraciones, adaptador y pruebas (T001 a T018).
  - GPT dio **NO GO** sobre `38bcbfa` (run 49306629082): F197-01 (la lectura expandía siempre 60 meses) y F197-02 (un ajuste podía apuntar a algo que ya no era elegible).
  - **NO GO** acotado sobre `03b42a1` (run 49327873158): F197-02a (la última instancia de hoy sin resolver se rechazaba).
  - **GO definitivo sobre `daeb7e1`** (run 49385214719, `gate-completo` en verde). Con esto se cierra T017.
  - La pre-revisión del gestor no encontró F197-01 ni F197-02.
  - Lo fusionaron los fundadores en `77bb4eb` el 14 de diciembre de 2026.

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
- **`a11y-session` intermitente** de causa no determinada (run 49303927013, `tests/a11y/home-plan.a11y.ts`).
- **Sin prueba dirigida** de la cifra de intereses de toda la vida; el límite de 20 s a 60 meses no se midió.
- **Sin verificar:** un crédito cuyo plazo terminó sin registro de pago seguiría `active` y contaría como elegible.
