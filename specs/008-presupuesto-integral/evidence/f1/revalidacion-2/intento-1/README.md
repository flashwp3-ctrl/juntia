# F-1 · Revalidación 2 · Intento 1 (C1 y 3a sobre e641eb8): T018 falla

Corrida en juntia-dev con la migración de e641eb8. Se aplicaron C1 (políticas de lectura por fila) y 3a (`rv` por una
lateral y una sonda de la clave primaria), según el veredicto de GPT sobre de3381e (D1–D5). Se conserva íntegra, junto
con `falla-1/` y `revalidacion-1/`.

- **T014**: los diez pgTAP pasaron después de un reset del esquema: 01 (956), 04 (18), 15a (182), 15e (44), 17 (148),
  17a (110), 17b (141), 17c (53), 17d (117) y 17e (122).
- **T017**: DS-9 resembrada en 241 s, con recuentos idénticos a los de la primera siembra (`t017/seed.json`).
- **T018**: `t018/structure.json`. Los `plans-*.json` no se suben al repositorio; quedan en la carpeta de notas del
  gestor.

## Lo que pasó

- Sin timeouts. Ninguna lectura cancelada.
- Ningún Seq Scan. `enable_seqscan` vuelve a `on` después de cada lectura.
- La trampa no vio ninguna fila de Yo en ninguna celda. Sus controles positivos dieron 385, 383, 2 y 1 en las cuatro
  tablas.
- L3 corresponde en planes, filas por nodo, bucles y contadores.

## Lo que falla

1. **L2 y L4 · `distribution_shared_figures`.** La sonda de la última vigente de `distribution_figures` compara
   `r.month = coalesce(…)`.
   - Con la RLS, un `coalesce` no es a prueba de fugas. Por eso no entra en la condición de índice: queda como filtro
     detrás de las políticas.
   - La sonda recorre todas las vigentes anteriores a k: 1.461 filas en pocas frente a 17.940 en muchas en L2, y 3.313
     frente a 27.001 en L4.
   - Además, pocas usa planes personalizados y muchas el genérico. Es la caché de planes de plpgsql: en pocas el
     escaneo es un Index Scan y en muchas un Bitmap Heap Scan.
2. **L3 · `distribution_revisions` (no detectado por los diffs de esta corrida).**
   - El planificador aplanó la lateral de 3a, y `r.id = coalesce(…)` volvió a ser un filtro.
   - Resultado: un Index Scan de `distribution_revisions_pkey` **sin condición de índice**, que recorre las 1.205
     revisiones (35 devueltas, 1.170 eliminadas por el filtro de la política).
   - Es igual en pocas y en muchas porque las revisiones no cambian entre los dos datasets.
   - La trampa no lo vio: la política permisiva descarta esas filas antes de evaluar la restrictiva. Sí lo registran los
     contadores independientes.
   - Es un acceso a filas de Yo ajenas (O175-1(ii)).
3. **L1 · `distribution_shared_figures`.** Contadores `idx_tup_fetch` 28 frente a 50.
   - Los planes son idénticos, con las mismas filas por nodo, cero heap fetches y cero filas eliminadas por filtro.
   - Por tanto, la diferencia no viene de la ejecución. La hipótesis es que viene de la planificación (estimación de
     selectividad con `get_actual_variable_range`). Queda por separar con el diagnóstico de D6.

## Corrección (intento 2)

- La sonda de la vigente resuelve el mes en su propia lateral, con `offset 0` para que no se aplane, y lo compara como
  columna.
- 3a lleva `offset 0` en la lateral.
- `measure.mjs` falla ahora ante cualquier Index Scan o Index Only Scan sin condición de índice sobre las cinco tablas
  (`unbounded`), para que el caso 2 no vuelva a pasar inadvertido.

## Planes JSON completos (añadido después, D7.5)

Para revisión independiente, los planes de `auto_explain` de esta corrida están comprimidos con gzip en
`t018/planes/` (copia exacta de la carpeta de notas del gestor `f1-revalidacion-2-intento-1-planes/`). Cada archivo pesa menos de 2 MB; solo
contienen identificadores ficticios de DS-9 y el texto de las funciones de la distribución, sin credenciales ni datos
reales. El resultado de esta corrida no cambia: sigue siendo FAIL.
