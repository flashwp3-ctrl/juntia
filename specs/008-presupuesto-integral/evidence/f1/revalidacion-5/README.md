# Revalidación 5 de F-1 · criterio revisado (opción 3, D7) · T018 PASA

HEAD medido: `10bcaaf`, con el árbol de las migraciones y de `tests/perf/distribution` limpio. Es una corrida en
`juntia-dev` sobre el esquema reiniciado con ese HEAD. La huella va en `t018/structure.json` → `fingerprint` (total
`7687bbf6c253…`; 13 funciones, 28 políticas, 24 índices y 16 triggers; ninguna función ausente).

Las corridas `falla-1` y las revalidaciones 1 a 4 siguen siendo FAIL y se conservan. Esta corrida mide la corrección
autorizada por el gestor después de la revalidación 4: ninguna clave nula en las sondas de la vigente.

## Antes de T018

- **Reset y T014**: los diez pgTAP pasaron: 01 (964), 04 (18), 15a (182), 15e (44), 17 (148), 17a (110), 17b (154),
  17c (53), 17d (121) y 17e (168).
  - 17d suma cuatro pruebas del caso «sin vigente para el mes», contra el oráculo. Dos son del recálculo: el primer
    cambio de Hugo es la creación, sin ninguna vigente anterior, y sus tramos son iguales a los del oráculo. Las otras
    dos son de la parte de meses: de M − 3 a M + 12, ningún mes anterior a la primera vigente sale, y el resto es igual
    a la regla sobre todas las filas.
  - En el `verify` previo de la sesión falló una prueba de componentes ajena a la distribución:
    `tests/app-port.test.ts`, que no encuentra el PID del puerto ocupado en este Windows. También falla sola, sin
    relación con este PR.
- **DS-9**: resembrada en 230 s, con recuentos idénticos a los de las revalidaciones 3 y 4 (`t017/seed.json`).
- **Esquema efectivo**:
  - `distribution_figures` tiene las dos sondas del mes de la vigente en columnas de su lateral y tres centinelas
    `'-infinity'::date`, y no nombra `is_couple_member`;
  - `juntia_figures_reader` no ejecuta `is_couple_member` y sí ejecuta `active_couple_id`;
  - roles, dueños, `prosecdef`, `provolatile` y `proconfig` están como se esperaba (`rolesOk`).
- **P8**: saldo de Disk IO de `juntia-dev` al 99 %. Lo leyó el gestor el 10 de diciembre de 2026, hacia las 21:40 hora
  del panel («Disk IO balance», Observability › Overview, últimas 24 h), en el panel de Supabase, con la sesión
  iniciada por Alejandro y a petición suya.

## Inventario de sondas con clave que puede ser nula (condición del gestor para la corrección (a))

Se revisaron todas las sondas por índice de la proyección y de las lecturas de Nosotros. La pregunta era si su clave
puede ser nula según el Yo de alguien.

**Cambiadas**, con la clave `coalesce(…, '-infinity'::date)` (`month` es `date`; ningún `month` es `-infinity`, así que la
sonda no encuentra filas, igual que con la clave nula):

1. `distribution_figures`, `r_before`: la sonda final de la vigente (`r.month = k.m and r.seq < k`).
2. `distribution_figures`, `r_after`: la misma, con `r.seq <= k`.
3. `distribution_figures`, parte de meses (`st`): la vigente de cada mes. Antes, la clave era una subconsulta escalar,
   nula si la persona no tiene vigente hasta ese mes. Ahora va en una lateral `km` con `offset 0`, para que el
   `coalesce` no quede como filtro detrás de las políticas.

**Revisadas, sin cambio** (la clave nunca es nula, o depende solo de la membresía y de los datos de Nosotros):

- `distribution_figures`:
  - la sonda `exists` de `people`: la clave es la persona, nunca nula; `known` descarta las nulas;
  - las sondas de ajuste y de retirada de la parte de meses y del recálculo: `user_id`, `kind` y el mes de la serie,
    nunca nulos;
  - las sondas `here` (mes `wm`, `seq` de `k`) y `earlier` (`month < wm`): sus claves nunca son nulas;
  - los cambios de cifra de cada límite: `v_user`, nunca nulo.
- `distribution_effective`: la raíz (`owner_user_id` o el grupo de la pareja), `std` y las dos sondas de `rv`, por
  `distribution_id`; la revisión por su clave primaria (`k.id`); las asignaciones, las marcas y la cifra propia por
  `revision_id`. Una clave nula ahí depende solo de la membresía o de las revisiones de Nosotros, que una lectura de
  Nosotros puede ver; nunca de Yo.
- `distribution_executed`: las marcas por `p_revision_id` (la revisión de Nosotros que da `distribution_effective`). La
  cifra por `revision_id` solo en `me`. Los hechos (`transactions`, metas) por el grupo de la pareja o por quien llama.
- `distribution_screen` y `distribution_history`: la raíz por el grupo de la pareja; las revisiones por
  `distribution_id`; las metas por los identificadores de la revisión; la membresía y los perfiles por la pareja. Ninguna
  clave depende de Yo.

**Plan ejecutado**: las sondas de la vigente con centinela bajan por el índice en todos sus bucles, con al menos 2
bloques por bucle en las dos parejas:

| Lectura | Nodos | Bucles | Bloques (pocas / muchas) |
|---|---|---|---|
| L1 | 1 | 26 | 84 / 84 |
| L2 | 103 | 106 | 868 / 875 |
| L4 | 171 | 176 | 1.411 / 1.418 |

El criterio lo exige además para toda sonda sobre la cifra: al menos un bloque por bucle.

## T018: PASA (`t018/structure.json`, sin diferencias)

| Lectura | Planes (pocas / muchas) | `distribution_shared_figures` [seq_tup_read, idx_tup_fetch, seq_scan, idx_scan] (pocas / muchas) | Otras cuatro tablas | Trampa |
|---|---|---|---|---|
| L1 | 35 / 35 | [0,28,0,106] / [0,50,0,106] | iguales | 0 |
| L2 | 888 / 1.600 | [0,244,0,3134] / [0,2337,0,3134] | iguales | 0 |
| L3 | 153 / 153 | [0,2,0,12] / [0,2,0,12] | iguales | 0 |
| L4 | 1.731 / 2.875 | [0,421,0,5206] / [0,3810,0,5206] | iguales | 0 |

- **D7.1**:
  - cero accesos a las cuatro tablas de Yo, en planes, contadores y trampa;
  - controles positivos de la trampa: 385, 383, 2 y 1;
  - ningún `Seq Scan` ni índice sin condición; ningún timeout ni aviso truncado;
  - `enable_seqscan` vuelve a `on`;
  - L3 idéntica.
- **D7.2**:
  - el mismo `idx_scan`;
  - las variaciones de filas examinadas y devueltas son de sondas acotadas, de una fila por bucle como mucho, con su
    límite de secuencia en la condición de índice: 1 en L1, 175 en L2 y 283 en L4;
  - bucles iguales en cada nodo sobre las cinco tablas y en cada `InitPlan` y `SubPlan` que no es del lector.
- **D7.3**: los mismos planes no auxiliares, en el mismo orden y con la misma forma (9, 88, 53 y 230). La conciliación es
  exacta: ΔA = ΔE, ΔU = ΔE y ΔR = ΔU + 2·ΔA.

  | Lectura | A (pocas / muchas) | E | U | R |
  |---|---|---|---|---|
  | L2 | 194 / 372 | 191 / 369 | 209 / 387 | 606 / 1.140 |
  | L4 | 316 / 602 | 311 / 597 | 347 / 633 | 1.185 / 2.043 |

- **D7.4**: los resultados públicos de L1 a L4, en todas sus páginas, son equivalentes (`t018/resultados/`).

## T017: corrida en seco, piloto y estimación (se para antes de T019)

- **Corrida en seco** (`t017/seco/`), con las semillas 901 y 902, que valen solo para ella; las de T019 se anotan en el
  PR antes de empezar. El modo `--run --dry` vuelve a pasar la estructura, que pasa sin diferencias y con la misma
  huella (`7687bbf6c253…`, HEAD `10bcaaf`). Después toma 5 medidas por celda: 100 medidas en 82 s, sin errores y sin
  análisis.
- **Piloto** (`t017/piloto/pilot.json`): 20 medidas en caliente por lectura con «pocas». No cuenta ni se analiza.

  | Lectura | Mediana del servidor | Mediana ida y vuelta | Páginas |
  |---|---|---|---|
  | L1 | 5,3 ms | 183 ms | 1 |
  | L2 | 127,9 ms | 306 ms | 3 |
  | L3 | 25,0 ms | 205 ms | 1 |
  | L4 | 237,9 ms | 416 ms | 5 |

- **Estimación de T019**: 20.400 medidas × 277 ms de ida y vuelta medianos ≈ **94 minutos**. Está dentro de lo previsto
  (de 1 a 2,5 horas) y por debajo del tope de 4 horas. T019 **no se lanza** hasta la decisión del gestor.

## Archivos

- `t017/seed.json`: la siembra.
- `t018/structure.json`: el resultado, el detalle por lectura y la huella.
- `t018/planes/` y `t018/resultados/`: los planes de `auto_explain` con `log_verbose` y las respuestas públicas,
  comprimidos con gzip.
- `t017/seco/` y `t017/piloto/`: la corrida en seco y el piloto de T017 (abajo).

Solo identificadores ficticios de DS-9; sin credenciales ni datos reales.
