# Consumo anómalo de egress en Supabase (10 y 11 de diciembre de 2026)

Informe de causa raíz, 13 de diciembre de 2026. Investigación de solo lectura: no se escribió en desarrollo ni en producción y no
se repitió ninguna carga. Las horas son UTC salvo que diga «local» (Colombia, UTC−5).

## Conclusión

| Afirmación | Estado | Confianza |
| --- | --- | --- |
| El arnés de medición F-1 de la 008 (`tests/perf/distribution/measure.mjs --structure`) generó planes en `juntia-dev` y los recibió por el pooler entre el 10 y el 11; los guardados suman **525,8 MB** descomprimidos | **Demostrado** | Alta |
| Ese arnés es la causa principal de los 3,001 GB del 10 de diciembre | **Probable**, no confirmada en su totalidad | Media |
| Hubo acceso no autorizado | **Sin indicios**. No se puede descartar del todo | Media |

## Datos de partida (aportados por los fundadores desde el Usage Dashboard)

5,85 GB de 5 GB en el ciclo, todo de `juntia-dev`; el 10 de diciembre, 3,001 GB por Shared Pooler (casi todo el tráfico del día),
con PostgREST y Auth insignificantes; otro pico el 11. El informe no accedió al panel.

## Mecanismo

El arnés activaba `auto_explain` con `log_nested_statements`, `log_analyze`, `log_verbose`, formato JSON y `log_level='notice'`.
Así **cada sentencia anidada** (hasta 7.754 por lectura, según los README) devolvía su plan completo al cliente como aviso, a través del
pooler. Además, si la celda fallaba por `statement_timeout` (2 min), el arnés **descargaba los avisos y los descartaba**
(`if (res.error) … continue`), sin dejar archivo.

## Evidencia

1. **Planes guardados en disco** (notas del gestor, `f1-*-planes/*.json.gz`, descomprimidos):

   | Corrida | Hora (UTC) | Tamaño |
   | --- | --- | --- |
   | T018, primera (falla 1) | 10 dic 22:24 | 198,9 MB (un archivo de 89,1 MB) |
   | Revalidación 1 | 10 dic 23:39 | 70,1 MB |
   | Revalidación 2, intentos 1 y 2 | 11 dic 00:27 y 00:42 | 98,7 y 96,5 MB |
   | Revalidación 3 | 11 dic 02:00 | 61,5 MB |
   | **Total** | | **525,8 MB** (269,0 el 10; 256,7 el 11) |

   Es el tamaño de los archivos, **no una medición de los bytes transmitidos**, ni necesariamente un límite inferior: el archivo se
   volvió a serializar (con otro espaciado) y el aviso viaja con contexto y protocolo que el archivo no tiene. Demuestra que esos
   planes se generaron y se recibieron, y su orden de magnitud.
2. **`pg_stat_statements` de `juntia-dev`** (válido desde el 9 dic 06:55): 139 transacciones que activan `auto_explain`, la primera el
   **10 dic 22:14:02**. Son más que las que dejaron archivo. No registra bytes ni direcciones, y había descartado 247 bloques de
   entradas.
3. **Corridas sin archivo:** las pruebas del arnés antes de la primera corrida, las celdas L2 y L4 «muchas» que no terminaron en la
   falla 1 y en la revalidación 1 (según sus README) y las revalidaciones 4 a 6, cuyos planes no se guardaron.
4. **Lo demás que se descartó como fuente principal:**
   - sin sentencias `COPY` registradas, la huella de `pg_dump`, `pg_restore` y `\copy` (con la salvedad de las entradas descartadas);
   - la corrida T019 (tiempos) devuelve muy poco por muestra: su `raw.csv` pesa 0,6 MB;
   - antes de las 22:14 del 10, las transcripciones que hay en el equipo no muestran cargas, y las entradas de la base suman pocas filas;
   - la medición D-8 de la 007 fue el 9.

**Por qué no está confirmada.** Del 10 (UTC) hay archivos por 269 MB, frente a 3.001 MB consumidos. El resto cuadra con las celdas descartadas (una celda
chica ya produjo 89 MB, y las «muchas» ejecutan más sentencias y corrían hasta el límite de 2 minutos) y con las corridas sin
archivo, pero nada de eso quedó medido. Si el panel agrupa por día UTC, los 3 GB tendrían que haberse descargado entre las 22:14 y las 24:00 (unos
0,5 MB/s de media, posible); la zona horaria del panel no está verificada.

**El pico del 11.** En la base de datos: las revalidaciones 2 a 6 (00:00 a 04:19) y las corridas de `e2e:dev` del PR B de la 008
(desde las 15:10). No se conoce su volumen.

## Acceso no autorizado

| Comprobación | Resultado |
| --- | --- |
| Contraseñas y clave secreta reales de `.env.test` en todo el historial de Git (comparación exacta, sin imprimirlas) | Ninguna |
| Patrones de claves y cadenas de conexión en el historial | Solo datos ficticios de `tests/perf/distribution/stats.test.ts` |
| Archivos `.env` versionados alguna vez | Solo `.env.test.example` |
| Secretos en GitHub Actions | El repositorio no tiene ninguno; los jobs de PR no reciben secretos, así que ni logs ni artefactos pueden contenerlos |
| Colaboradores y forks | Las dos cuentas de los fundadores; 0 forks |
| Conexiones abiertas al consultar | Solo servicios de Supabase y la propia consulta |

**Límites:** los logs del plan Free se conservan alrededor de un día, así que no hay registro de conexiones ni de IP del 10; no se
pudo comprobar el panel, el gestor de contraseñas ni otros equipos; la sesión que ejecutó el arnés no dejó transcripción en este
equipo (la cronología sale de commits, archivos y la base); las alertas de `secret scanning` de GitHub no estaban disponibles.

**Comprobación barata pendiente:** con las pruebas detenidas, el egress de `juntia-dev` debe quedar casi plano. Si sigue subiendo,
hay otro consumidor: rotar la contraseña de la base y la clave secreta.

## Por qué no bastó lo del 5 de diciembre

- Aquellas medidas respondían a una alerta de **Disk IO**: limitaban workers, reinicios y corridas completas. No miraban el egress.
- Hablaban de **pruebas**. El arnés F-1 era una **medición** y quedó fuera.
- El guardia de destino comprobaba **a qué proyecto** se apuntaba, no **cuánto** se iba a mover: el arnés lo pasó.
- La estimación previa de T019 fue en **minutos**, no en bytes; las revalidaciones se repitieron sin mirar el consumo.
- Eran reglas escritas, sin barrera técnica ni umbral. El primer aviso fue el correo del proveedor.

La responsabilidad es del proceso que dirigió el gestor: el arnés se diseñó, se revisó y se repitió sin preguntar cuánto descargaba.

## Medidas

1. Pruebas con Supabase solo en GitHub Actions; `juntia-dev` bloqueado por defecto en código y en las reglas de los agentes.
2. Política de consumo con umbrales y reporte de anomalías (`docs/TESTING.md`), con los planes hacia el cliente bloqueados incluso
   con el opt-in y el arnés de `tests/perf/` suspendido.
3. Estimación de bytes antes de cualquier operación alojada; sin `auto_explain` hacia el cliente.
4. Fundadores: revisar el panel cada día durante la investigación y el desarrollo intensivo, y confirmar que el egress se quedó
   plano.

## Cómo verificarlo de forma independiente

- Los tamaños de los archivos: los planes de las revalidaciones 1 y 2 y de la falla 1 están versionados en
  `specs/008-presupuesto-integral/evidence/f1/**/planes/`; `gzip -dc archivo | wc -c`.
- El mecanismo: `tests/perf/distribution/measure.mjs` (la constante `AUTO_EXPLAIN` y la función `structure`).
- La primera activación: `select stats_since, calls from extensions.pg_stat_statements where query ilike 'set local auto_explain%';`
  en `juntia-dev`.
- El bloqueo: `tests/dev-target-cloud-block.test.ts`.
