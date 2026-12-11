# Revalidación 6 de F-1 · T018 bajo la decisión 34.26 · PASA

- **HEAD**: `4c5296d` (push 11). Criterio: `D7 con la decisión 34.26 (validación por celda, bloqueantes sin árbol,
  diagnóstico de forma, número y D7.3)`, el mismo `CRITERION_VERSION` que usará el preflight de T019.
- **Fecha**: 11 de diciembre de 2026, ~04:17–04:25 UTC (10 de diciembre, noche, en Bogotá). `juntia-dev` en exclusiva.

## ANALYZE sin reinicio ni resiembra (decisión del gestor)

El SQL de siembra, el esquema y la seguridad no cambiaron desde `10bcaaf`, así que el gestor decidió no reiniciar ni
resembrar. Sobre el DS-9 de la revalidación 5 se corrió solo el ANALYZE de tras la siembra:
`node tests/perf/distribution/seed-ds9.mjs --analyze-only`. Hace vacuum analyze de las cinco tablas de la distribución y
analyze de `group_members`, `groups`, `transactions` y `transaction_allocations` (2 s). El recuento por pareja cuadra:
pocas y pocas′ con 50 operaciones de Ana y 45 cambios de cifra; muchas con 1.000 y 45 (`analyze/seed.json`).

- **Huella A, identidad del candidato**: `2d3cf2185695…`, la misma antes y después del ANALYZE, en la estructura y al
  terminar. Comparada elemento por elemento con la huella de la revalidación 5 (`7687bbf6c253…`, formato anterior, sin
  A/B; `analyze/comparador-A.json`): **funciones con sus atributos, políticas, índices, triggers y dataset por tabla,
  iguales**. Cambian, a propósito, los blobs de `seed-ds9.mjs`, `ds9.mjs` y `measure.mjs` (34.26); `stats.ts` es igual.
- **Huella B, entorno estadístico**: `1f513592e819…` antes del ANALYZE y `727b3fd54100…` después, igual en la estructura y
  al terminar: ningún análisis durante T018. Las fechas y cuentas de análisis de antes y después están en
  `analyze/antes/` y `analyze/despues/`.
- La huella de `analyze/antes/` marca el árbol como sucio: había un archivo sin confirmar en `tests/perf/distribution`
  (un script de la alerta D-8, ajeno a la medida). Se sacó del árbol antes de recalcular `analyze/despues/`, que está
  limpia, igual que la estructura y `t018/huella-fin/`.

## Resultado: PASA (cero bloqueantes)

- Trampa a cero en las ocho celdas; controles positivos 385/383/2/1; roles, RLS, dueños y atributos en verde.
- Contadores de la cifra iguales a los de la revalidación 5: L1 [0,28,0,106]/[0,50,0,106]; L2 [0,244,0,3134]/[0,2337,0,3134];
  L3 [0,2,0,12] en las dos; L4 [0,421,0,5206]/[0,3810,0,5206]. Mismo `idx_scan`; solo varía `idx_tup_fetch`.
- Cada condición de sonda con los mismos bucles en las dos parejas; las lecturas de la clase ii con las mismas filas;
  las mismas sentencias; resultados públicos equivalentes, con todas las páginas.

**Diagnóstico de 34.26** (no bloquea, se guarda):
- L2: «InitPlan de current_uid no conciliado (Δ 178 frente a Δ 179)»;
- L2: «885 planes anidados en pocas y 1600 en muchas»;
- L2: «el plan interno no auxiliar 32 tiene otra forma en muchas»;
- L4: «1665 planes anidados en pocas y 2809 en muchas».

La consulta de cambios de cifra de L2 sigue con la forma del primer intento de T019 **también después del ANALYZE**: en
«pocas», agregado ordenado con 1–2 filas estimadas; en «muchas», `Hashed` con 8. Otra observación: L3 tiene 126 planes
y L4 1.665/2.809, frente a 153 y 1.731/2.875 en la revalidación 5, en las dos parejas por igual.

## Observaciones (registro, sin diagnosticar; el gestor las recoge tal cual)

1. La forma «Sorted» de la consulta de cambios de cifra en «pocas» (1–2 filas estimadas frente a 8) **persiste después de
   un ANALYZE nuevo**. La huella de antes del ANALYZE (`analyze/antes/`) registra el último análisis de la cifra: manual a
   las 03:02:38 y automático a las 03:02:10, con el reloj del servidor. Los dos caen al terminar la siembra de la
   revalidación 5, y no hubo otro hasta este ANALYZE. **La hipótesis de un autoanálisis entre la revalidación 5 y T019
   queda debilitada**, sin diagnosticar. Hay otras explicaciones compatibles: un autovacuum sin análisis que actualice
   reltuples, relpages o relallvisible (B los incluye en su hash, pero no registra las fechas de vacuum; el gestor decidió
   no cambiar el instrumento ahora), o el plan genérico frente al plan a medida de PL/pgSQL.
2. L3 tiene 126 planes, y L4 1.665/2.809, frente a 153 y 1.731/2.875 en la revalidación 5, igual en las dos parejas.

## Archivos

`analyze/` (seed, huellas antes y después, comparador A); `t018/structure.json`, `t018/huella-fin/`, `t018/planes/` y
`t018/resultados/` (comprimidos con gzip). Solo identificadores ficticios de DS-9; sin credenciales ni datos reales.
