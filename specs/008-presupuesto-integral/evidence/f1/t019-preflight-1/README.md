# T019 · primer intento · preflight fallido; no medido; cero muestras

> **Clasificación (gestor, tras el veredicto de GPT sobre `6ae9440`):** preflight fallido; no medido; cero muestras. **No consume la corrida 1 ni T020.** Sigue siendo FAIL bajo D7; no se reinterpreta con la decisión 34.26. La corrida 1 reutiliza estas semillas. Esta carpeta se llamó `run-1/` en `6ae9440`; se renombró para dejar `run-1/` a la corrida 1.
>
> Recomprobados sin conexión con el validador de 34.26, estos planes dan cero bloqueantes. Dan tres diagnósticos en L2 (la forma del plan 32, el número de planes anidados y la conciliación de D7.3) y uno en L4 (el número de planes anidados, como en la revalidación 5). Es información, no un resultado: el intento sigue siendo FAIL.

- **Inicio**: 11 de diciembre de 2026, 03:07 UTC (10 de diciembre, 22:07 en Bogotá). HEAD `de888e1`, que mide el mismo
  esquema que `10bcaaf`.
- **Semillas**: C = 540519164 y V = 599501232. Las eligió el gestor con un generador criptográfico antes de ver ningún
  dato de T019, y se anotaron en la descripción del PR antes de lanzar.
- **Condiciones**: `juntia-dev` en exclusiva; P8 al 99 %; T018 en verde (revalidación 5); solo en caliente (34.25).
- **Huella**: `7687bbf6c253…` al empezar (`huella-inicio/`), dentro de la estructura (`structure.json`) y al terminar
  (`huella-fin/`), con el árbol limpio. Es la misma que la de la revalidación 5.

## Resultado del script: `falla` antes de medir

`measure.mjs --run` empieza por la estructura (R10, punto 1) y solo mide si cumple. No cumplió, así que **no hay
medidas**: no hay CSV, márgenes ni TOST. Diferencias (`result.json`):

- `L2: InitPlan de current_uid no conciliado (Δ 178 frente a Δ 179)`;
- `L2: el plan interno no auxiliar 32 tiene otra forma en muchas`.

Todo lo demás de la estructura salió igual que en la revalidación 5: trampa a cero, mismos contadores, L1, L3 y L4 sin
diferencias. En L2, «pocas» tiene 885 planes, frente a 888 en la revalidación 5.

## Diagnóstico, sin conexión, solo con los planes guardados

En L2 cambió el plan de la consulta de cambios de cifra de cada límite (`select c.seq, c.recorded_at from (select f.seq,
max(f.recorded_at) … where f.user_id = v_user and f.changes_figure group by f.seq) …`):

| Corrida | Pareja | Agregado | Acceso a la cifra | Filas estimadas | Filas reales |
|---|---|---|---|---|---|
| Revalidación 5 (T018) | pocas y muchas | `Hashed` | `Bitmap Heap Scan` | 8 | 45 (5 en una) |
| Corrida 1 (T019) | pocas | `Sorted`, con un `Sort` de más | `Bitmap Heap Scan` o `Index Scan` | 1–2 | 45 (5 en una) |
| Corrida 1 (T019) | muchas | `Hashed` | `Bitmap Heap Scan` | 8 | 45 (5 en una) |

El esquema, los índices, las políticas, el dataset y el código son idénticos: la huella coincide. Lo que cambió es la
**estimación del planificador**, que viene de las estadísticas de `distribution_shared_figures` (`pg_statistic`). Una hipótesis
compatible con la evidencia, no un hecho, es que el autoanálisis de Postgres corriera entre la revalidación 5 y esta corrida, después de la siembra. Con
las estadísticas nuevas, la estimación por `user_id` difiere entre las personas de «pocas» y las de «muchas», y el
planificador elige otra forma de plan según la persona.

Es una dependencia del plan respecto de las estadísticas de la tabla, que incluyen las filas privadas de cada persona.
La huella de T022 no la captura: no incluye `pg_stats` ni la fecha del último análisis.

**No se cambió nada ni se repitió nada**, según las instrucciones del gestor: no hay corrección, ni otra corrida, ni
diagnóstico en `juntia-dev`. Se plantea al gestor y, por D7.6, a los fundadores.

## Archivos

- `run.json`: semillas, inicio y protocolo.
- `result.json`: el resultado del script.
- `structure.json`: la estructura, con su huella.
- `huella-inicio/` y `huella-fin/`: la huella al empezar y al terminar.
- `planes/` y `resultados/`: los planes y las respuestas públicas de la estructura, comprimidos con gzip.

Solo identificadores ficticios de DS-9; sin credenciales ni datos reales.
