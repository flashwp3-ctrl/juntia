# Revalidación 4 de F-1 · criterio revisado (opción 3, D7) · T018 FALLA

HEAD medido: `a6187cd`, con el árbol limpio; la huella va en `t018/structure.json` → `fingerprint` (total
`bbf8c801190e…`). Es una corrida en `juntia-dev` sobre el esquema reiniciado con ese HEAD. Las corridas `falla-1`,
`revalidacion-1`, `revalidacion-2` y `revalidacion-3` siguen siendo FAIL y se conservan.

Antes de esta corrida hubo un diagnóstico previo, no oficial, sobre `06ac096`: `diagnostico-previo/`. Ahí se halló la
sonda perezosa del mes de la vigente, cuya corrección autorizó el gestor e incluye `a6187cd`.

## Antes de T018

- **Reset y T014**: los diez pgTAP pasaron: 01 (964), 04 (18), 15a (182), 15e (44), 17 (148), 17a (110), 17b (154),
  17c (53), 17d (117) y 17e (168). 17d incluye el oráculo de tramos, así que `r_before` y `r_after` conservan su
  equivalencia funcional.
- **DS-9**: resembrada en 232 s, con recuentos idénticos a los de la revalidación 3 (`t017/seed.json`).
- **Esquema efectivo**:
  - `distribution_figures` tiene las dos sondas en columnas de su lateral (`k0.here`, dos veces) y no nombra
    `is_couple_member`;
  - `juntia_figures_reader` no ejecuta `is_couple_member` y sí ejecuta `active_couple_id`;
  - roles, dueños, `prosecdef`, `provolatile` y `proconfig` están como se esperaba (`rolesOk`).
- **P8**: saldo de Disk IO de `juntia-dev` al 99 %. Lo leyó el gestor el 10 de diciembre de 2026, hacia las 21:40 hora
  del panel («Disk IO balance», Observability › Overview, últimas 24 h), en el panel de Supabase, con la sesión
  iniciada por Alejandro y a petición suya.

## Resultado de T018: FALLA

Diferencias que encontró el criterio, únicas:

- `L2 distribution_shared_figures: 3132 sondas en pocas y 3133 en muchas` (`idx_scan`);
- `L4 distribution_shared_figures: 5201 sondas en pocas y 5202 en muchas`.

Todo lo demás cumple:

- trampa en cero en las ocho celdas, y controles positivos 385, 383, 2 y 1;
- ni `Seq Scan` ni índices sin condición, ningún aviso truncado ni timeout;
- L1 y L3 idénticas en planes y contadores;
- en las cuatro lecturas, los mismos planes no auxiliares, en el mismo orden y con la misma forma;
- bucles iguales en cada nodo sobre las cinco tablas y en cada `InitPlan` y `SubPlan` que no es del lector, así que
  las dos sondas del mes ya corren siempre;
- conciliación de D7.3 exacta: en L2, A 194/372, E 191/369, U 209/387, R 606/1140; en L4, A 316/602, E 311/597,
  U 347/633, R 1185/2043;
- variaciones de la cifra solo en sondas acotadas de una fila por bucle como mucho, con su límite de secuencia en la
  condición de índice: 175 en L2 y 283 en L4;
- resultados públicos de L1 a L4 equivalentes (D7.4).

## Diagnóstico, sin conexión, solo con los planes de esta corrida

Los nodos `Index Scan` e `Index Only Scan` sobre `distribution_shared_figures` tienen los mismos bucles en «pocas» y en «muchas»: 3.130 en L2 y 5.196 en L4. Se ejecutan las mismas sondas, con la misma condición de índice. `idx_scan` no es igual a los bucles (también cuenta los `Bitmap Index Scan` y no cuenta las búsquedas descartadas), pero su diferencia entre parejas coincide exactamente con la de los bucles sin ningún bloque leído.

La diferencia está en la sonda final de la vigente, `r.month = coalesce(k0.here, k0.earlier) and r.seq < k`. Cuando
Ana no tiene ninguna vigente que rija ese mes, la clave es nula. Con una clave nula, el btree de PostgreSQL 17 descarta
la búsqueda antes de bajar por el índice: no lee bloques y no cuenta `idx_scan`, aunque el nodo cuente el bucle.

En los planes, esos bucles son los del nodo con 0 bloques leídos:
- L2: 2 en «pocas» y 1 en «muchas»;
- L4: 5 en «pocas» y 4 en «muchas».

Eso explica exactamente Δ`idx_scan` = 1. La causa es un mes de L2 y L4 en el que Ana, en «pocas», no tiene vigente
anterior al cambio y, en «muchas», sí: en DS-9, las operaciones privadas intercaladas de «muchas» incluyen vigentes. En L3, los
únicos nodos sin bloques leídos son sondas por `revision_id`, con 0 bucles en las dos parejas. El detalle va en
`t018/analisis-idx-scan.json`.

**No se cambió nada después de la falla**, según la instrucción del gestor. Se plantea al gestor (ver la descripción
del PR).

## Archivos

- `t017/seed.json`: la siembra de DS-9.
- `t018/structure.json`: el resultado, el detalle por lectura y la huella.
- `t018/planes/`: los planes de `auto_explain` con `log_verbose`, comprimidos con gzip.
- `t018/resultados/`: las respuestas públicas de L1 a L4, comprimidas con gzip.
- `t018/analisis-idx-scan.json`: los nodos con bucles sin bloques leídos.

Solo identificadores ficticios de DS-9; sin credenciales ni datos reales.
