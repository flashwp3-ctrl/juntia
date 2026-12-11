# Revalidación 4 · diagnóstico previo (NO OFICIAL: no es T018)

Corrida de diagnóstico del criterio revisado de T018 (opción 3, D7), hecha el 10 de diciembre de 2026 sobre el esquema de
`06ac096` en `juntia-dev`, con DS-9 sembrada en la revalidación 3. **No es la T018 oficial ni cuenta como evidencia de
F-1**: sirvió para probar el criterio antes de la corrida oficial. Se conserva para que el hallazgo no quede oculto.

## Hallazgo

En L2 y L4, al recalcular los tramos de cada cambio de cifra (`r_before` y `r_after` de `distribution_figures`), el mes de
la vigente era `coalesce(<sonda «vigente en wm»>, <sonda «último mes anterior con vigente»>)`. El `coalesce` es perezoso:
la segunda sonda solo corría si la primera no encontraba nada. En el plan 82 de L2 y en el plan 193 de L4 esa segunda
sonda (`Index Only Scan` sobre `distribution_shared_figures_rule`, con `user_id`, `kind = 'standing'` y `month < wm` en su
condición de índice) corre **1 vez en «pocas» y 0 en «muchas»**: el número de sondas dependía de las vigentes privadas de
Ana, lo que D7.2 prohíbe. El criterio lo detecta como bucles distintos de un `InitPlan` que no es del lector y como
«1 sondas en pocas y 0 en muchas».

Todo lo demás cumplía el criterio revisado: L1 y L3 sin diferencias; la conciliación de D7.3 exacta en L2 y L4
(ΔA = ΔE, ΔU = ΔE y ΔR = ΔU + 2·ΔA); las demás variaciones de la cifra, sondas acotadas de una fila por bucle como mucho,
con su límite de secuencia en la condición de índice; resultados públicos de L1 a L4 equivalentes (D7.4); trampa a cero.

## Corrección (autorizada por el gestor el 10 de diciembre de 2026)

Las dos sondas van en columnas de su propia lateral con `offset 0` y se evalúan siempre; después se elige con
`coalesce(k0.here, k0.earlier)`. Es una corrección de implementación dentro del contrato, para cumplir D7.2. La T018
oficial corre después del reset, T014, la resiembra y la verificación de la huella (`../t018/`).

## Archivos

- `structure.json`: salida de esta corrida, con una versión intermedia del criterio, que todavía comparaba los bucles
  de los nodos en memoria (`CTE Scan`, `Limit`) y exigía `user_id` en toda condición de índice de la cifra. La versión
  final compara los bucles de los nodos sobre las cinco tablas y de cada `InitPlan` y `SubPlan`, como el criterio
  anterior, y admite también `revision_id`.
- `recomparacion-criterio-final.json`: los mismos planes, comparados de nuevo sin base de datos con el criterio final
  (`compareCells`): quedan solo las tres diferencias de la sonda perezosa en L2 y otras tres en L4.
- `planes/`: los planes de `auto_explain` (con `log_verbose`), comprimidos con gzip.
- `resultados/`: las respuestas públicas de L1 a L4 (todas las páginas), comprimidas con gzip.

Solo identificadores ficticios de DS-9; sin credenciales ni datos reales.
